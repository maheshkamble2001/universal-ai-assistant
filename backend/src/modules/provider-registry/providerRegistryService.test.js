import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { initializeProviderRegistrySchema } from "../../database/schema/providerRegistrySchema.js";
import {
  applyGeneratedProviderVersions,
  applyRegenerationPreview,
  createProviderRegistryEntry,
  createProviderVersion,
  createRegenerationPreview,
  getProviderRegistryDetails,
  deleteProviderRegistryEntry,
  deleteProviderVersion,
  listProviderRegistry,
  syncLegacyProviders,
} from "./providerRegistryService.js";

function setup() {
  const database = new Database(":memory:");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY);
    INSERT INTO users (id) VALUES (1), (2);
    CREATE TABLE ai_providers (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      provider_type TEXT,
      is_enabled INTEGER NOT NULL DEFAULT 0
    );
    INSERT INTO ai_providers (id, name, slug, provider_type, is_enabled)
    VALUES (7, 'Legacy Gemini', 'legacy-gemini', 'external', 1);
    CREATE TABLE ai_models (
      id INTEGER PRIMARY KEY,
      provider_id INTEGER NOT NULL,
      model_key TEXT NOT NULL,
      display_name TEXT,
      version_label TEXT,
      configuration_json TEXT DEFAULT '{}'
    );
    INSERT INTO ai_models (id, provider_id, model_key, display_name, version_label)
    VALUES (9, 7, 'gemini-test-model', 'Gemini Test Model', 'v-test');
    CREATE TABLE ai_profiles (
      id INTEGER PRIMARY KEY,
      provider_id INTEGER NOT NULL,
      model TEXT NOT NULL
    );
    INSERT INTO ai_profiles (id, provider_id, model) VALUES (3, 7, 'gemini-test-model');
  `);
  initializeProviderRegistrySchema(database);
  return database;
}

const user = { id: 1, isMasterAdmin: false };
const otherUser = { id: 2, isMasterAdmin: false };

test("legacy runtime Providers are mirrored with stable IDs without exposing secrets", () => {
  const database = setup();
  assert.equal(syncLegacyProviders(database), 1);
  assert.equal(syncLegacyProviders(database), 1);
  const list = listProviderRegistry(database, user);
  const legacy = list.find((item) => item.legacy_provider_id === 7);
  assert.ok(legacy);
  assert.equal(legacy.id, "legacy-provider-7");
  assert.equal(legacy.scope, "SHARED");
  assert.equal(legacy.canManage, false);
  assert.equal(legacy.version_count, 2);
  assert.equal(legacy.integration_status, "INTEGRATED");
  assert.equal(legacy.active_reference_count, 1);
  assert.equal(list[0].id, legacy.id, "project-integrated Provider is listed first");
  const details = getProviderRegistryDetails(database, legacy.id, user);
  assert.equal(details.integration_status, "INTEGRATED");
  assert.equal(details.versions[0].version_key, "v1beta");
  assert.equal(details.versions[0].integration_status, "INTEGRATED");
  assert.equal(details.versions[1].integration_status, "NOT_INTEGRATED");
  assert.equal("encrypted_api_key" in legacy, false);
  database.close();
});

test("shared runtime Provider details remain read-only, including for Master Admin", () => {
  const database = setup();
  syncLegacyProviders(database);
  const masterAdmin = { id: 1, isMasterAdmin: true };
  const details = getProviderRegistryDetails(database, "legacy-provider-7", masterAdmin);
  assert.equal(details.scope, "SHARED");
  assert.equal(details.canManage, false);
  assert.throws(
    () => deleteProviderVersion(database, masterAdmin, "legacy-provider-7", "legacy-gemini-api-7"),
    /Shared runtime Providers are read-only/,
  );
  database.close();
});

test("users can create and update their own Providers and Versions", () => {
  const database = setup();
  const provider = createProviderRegistryEntry(database, user, {
    name: "Personal AI",
    websiteUrl: "https://example.com",
    documentationUrl: "https://example.com/docs",
  });
  assert.equal(provider.scope, "PERSONAL");
  assert.equal(provider.canManage, true);

  const version = createProviderVersion(database, user, provider.id, {
    versionType: "API",
    versionKey: "v1",
    setup: { steps: ["create key"] },
    compatibility: { sdk: "example-sdk" },
    documentationUrl: "https://example.com/docs/v1",
  });
  assert.equal(version.version_type, "API");
  assert.equal(version.version_key, "v1");

  const listed = listProviderRegistry(database, user);
  assert.ok(listed.some((item) => item.id === provider.id && item.version_count === 1));
  const otherProvider = createProviderRegistryEntry(database, otherUser, { name: "Other User Provider", slug: provider.slug });
  assert.equal(otherProvider.scope, "PERSONAL");
  assert.notEqual(otherProvider.id, provider.id);
  database.close();
});

test("personal Provider and Version deletion is blocked when referenced", () => {
  const database = setup();
  const provider = createProviderRegistryEntry(database, user, { name: "Referenced Provider" });
  const version = createProviderVersion(database, user, provider.id, { versionType: "MODEL", versionKey: "model-x" });
  database.prepare(`
    INSERT INTO provider_registry_references (provider_registry_id, version_registry_id, user_id, reference_type, reference_key)
    VALUES (?, ?, ?, 'TEST', 'profile:1')
  `).run(provider.id, version.id, user.id);

  assert.throws(() => deleteProviderVersion(database, user, provider.id, version.id), /referenced/);
  assert.throws(() => deleteProviderRegistryEntry(database, user, provider.id), /referenced/);
  assert.throws(() => deleteProviderRegistryEntry(database, otherUser, provider.id), /another user's/);
  database.close();
});

test("regeneration compares existing list, adds candidates, and never removes missing entries", () => {
  const database = setup();
  const existing = createProviderRegistryEntry(database, user, { name: "Keep Me" });
  const preview = createRegenerationPreview(database, user, [{
    name: "New Provider",
    websiteUrl: "https://new.example.com",
    documentationUrl: "https://new.example.com/docs",
    versions: [{ versionType: "API", versionKey: "v1" }],
  }]);

  assert.equal(preview.summary.add, 1);
  assert.equal(preview.summary.remove, 0);
  assert.equal(preview.keep.some((item) => item.id === existing.id), true);

  const applied = applyRegenerationPreview(database, user, preview.id);
  assert.equal(applied.added, 1);
  assert.equal(applied.removed, 0);
  const list = listProviderRegistry(database, user);
  assert.ok(list.some((item) => item.id === existing.id));
  assert.ok(list.some((item) => item.slug === "new-provider"));
  database.close();
});

test("regeneration compares and adds new API and Model Versions without removing old versions", () => {
  const database = setup();
  const provider = createProviderRegistryEntry(database, user, { name: "Versioned Provider" });
  createProviderVersion(database, user, provider.id, { versionType: "API", versionKey: "v1" });

  const preview = createRegenerationPreview(database, user, [{
    name: "Versioned Provider",
    slug: "versioned-provider",
    versions: [
      { versionType: "API", versionKey: "v1", displayName: "API v1" },
      { versionType: "API", versionKey: "v2", displayName: "API v2" },
      { versionType: "MODEL", versionKey: "model-new", displayName: "New Model" },
    ],
  }]);

  assert.equal(preview.summary.remove, 0);
  assert.equal(preview.summary.versionsAdded, 2);
  applyRegenerationPreview(database, user, preview.id);
  const detail = getProviderRegistryDetails(database, provider.id, user);
  assert.equal(detail.versions.length, 3);
  assert.ok(detail.versions.some((item) => item.version_key === "v1"));
  assert.ok(detail.versions.some((item) => item.version_key === "v2"));
  assert.ok(detail.versions.some((item) => item.version_key === "model-new"));
  database.close();
});

test("regeneration cannot mutate shared legacy Provider references", () => {
  const database = setup();
  syncLegacyProviders(database);
  const preview = createRegenerationPreview(database, user, [{
    name: "Legacy Gemini",
    slug: "legacy-provider-7",
    description: "Attempted replacement",
  }]);
  assert.equal(preview.summary.remove, 0);
  assert.ok(preview.keep.some((item) => item.slug === "legacy-provider-7"));
  assert.throws(
    () => deleteProviderRegistryEntry(database, user, "legacy-provider-7"),
    /Shared runtime Providers/,
  );
  database.close();
});


test("generated model versions are applied with availability and pricing metadata", () => {
  const database = setup();
  const provider = createProviderRegistryEntry(database, user, { name: "Personal Models Provider" });
  const result = applyGeneratedProviderVersions(database, user, provider.id, [
    { versionKey: "model-free", displayName: "Free Model", availabilityStatus: "AVAILABLE", pricingType: "FREE" },
    { versionKey: "model-paid", displayName: "Paid Model", availabilityStatus: "UNKNOWN", pricingType: "PAID" },
  ]);
  assert.deepEqual(result, { providerId: provider.id, added: 2, skipped: 0, total: 2 });
  const detail = getProviderRegistryDetails(database, provider.id, user);
  const free = detail.versions.find((item) => item.version_key === "model-free");
  assert.equal(free.availability_status, "AVAILABLE");
  assert.equal(free.configuration.pricingType, "FREE");
  assert.equal(free.source_verification_status, "UNVERIFIED");
  assert.throws(() => applyGeneratedProviderVersions(database, otherUser, provider.id, []), /another user's/);
  database.close();
});


test("only Master Admin can apply generated versions to shared Provider catalogues", () => {
  const database = setup();
  syncLegacyProviders(database);
  const sharedProviderId = "legacy-provider-7";
  const masterAdmin = { id: 1, isMasterAdmin: true };
  assert.throws(
    () => applyGeneratedProviderVersions(database, user, sharedProviderId, [
      { versionKey: "shared-model", displayName: "Shared Model", availabilityStatus: "AVAILABLE", pricingType: "FREE" },
    ]),
    /Only the Master Admin/,
  );
  const applied = applyGeneratedProviderVersions(database, masterAdmin, sharedProviderId, [
    { versionKey: "shared-model", displayName: "Shared Model", availabilityStatus: "AVAILABLE", pricingType: "FREE" },
  ]);
  assert.equal(applied.added, 1);
  const detail = getProviderRegistryDetails(database, sharedProviderId, masterAdmin);
  assert.ok(detail.versions.some((item) => item.version_key === "shared-model"));
  database.close();
});
