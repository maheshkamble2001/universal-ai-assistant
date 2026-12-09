import test from "node:test";
import assert from "node:assert/strict";
import { createProviderCredentialController } from "./createProviderCredentialController.js";
import { decryptProviderCredential } from "../infrastructure/providerCredentialCrypto.js";

const key = Buffer.alloc(32, 7);
function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}
function setup() {
  const provider = {
    id: 8, name: "Anthropic", slug: "anthropic", encrypted_api_key: null,
    encryption_iv: null, encryption_auth_tag: null, updated_at: null,
    async update(values) { Object.assign(this, values); },
    toJSON() { return { ...this }; },
  };
  const models = { AIProvider: { findByPk: async (id) => id === 8 ? provider : null } };
  const auditEvents = [];
  const auditLogger = async (event) => { auditEvents.push(event); };
  return { provider, auditEvents, controller: createProviderCredentialController({ models, encryptionKey: key, auditLogger }) };
}

test("stores provider credentials as authenticated ciphertext and never returns secrets", async () => {
  const { provider, controller } = setup();
  const res = response();
  await controller.save({ params: { providerId: "8" }, body: { apiKey: "private-api-key-value" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.configured, true);
  assert.equal(JSON.stringify(res.body).includes("private-api-key-value"), false);
  assert.notEqual(provider.encrypted_api_key, "private-api-key-value");
  assert.equal(decryptProviderCredential({
    version: 1, ciphertext: provider.encrypted_api_key, iv: provider.encryption_iv,
    authTag: provider.encryption_auth_tag,
  }, key, provider.slug), "private-api-key-value");
});

test("rejects missing encryption key without storing plaintext", async () => {
  const { provider } = setup();
  const controller = createProviderCredentialController({
    models: { AIProvider: { findByPk: async () => provider } }, encryptionKey: null,
  });
  await assert.rejects(controller.save({ params: { providerId: "8" }, body: { apiKey: "secret" } }, response()), {
    code: "PROVIDER_CREDENTIAL_ENCRYPTION_UNAVAILABLE", status: 503,
  });
  assert.equal(provider.encrypted_api_key, null);
});

test("rejects invalid credential values", async () => {
  const { controller } = setup();
  await assert.rejects(controller.save({ params: { providerId: "8" }, body: { apiKey: " " } }, response()), {
    code: "INVALID_PROVIDER_CREDENTIAL", status: 400,
  });
});

test("clears all encrypted credential columns and reports unconfigured", async () => {
  const { provider, controller } = setup();
  await controller.save({ params: { providerId: "8" }, body: { apiKey: "secret" } }, response());
  const res = response();
  await controller.clear({ params: { providerId: "8" } }, res);
  assert.equal(res.body.data.configured, false);
  assert.equal(provider.encrypted_api_key, null);
  assert.equal(provider.encryption_iv, null);
  assert.equal(provider.encryption_auth_tag, null);
});

test("authenticated encryption binds ciphertext to provider identity", async () => {
  const { provider, controller } = setup();
  await controller.save({ params: { providerId: "8" }, body: { apiKey: "secret" } }, response());
  assert.throws(() => decryptProviderCredential({
    version: 1, ciphertext: provider.encrypted_api_key, iv: provider.encryption_iv,
    authTag: provider.encryption_auth_tag,
  }, key, "different-provider"));
});

test("audits first-time credential saves without recording credential material", async () => {
  const { provider, auditEvents, controller } = setup();
  await controller.save({ params: { providerId: "8" }, body: { apiKey: "private-api-key-value" }, user: { id: 1 } }, response());
  assert.equal(auditEvents.length, 1);
  assert.equal(auditEvents[0].action, "PROVIDER_CREDENTIAL_SAVED");
  assert.equal(auditEvents[0].actorUserId, 1);
  assert.equal(auditEvents[0].metadata.providerSlug, "anthropic");
  assert.equal(JSON.stringify(auditEvents).includes("private-api-key-value"), false);
  assert.equal(JSON.stringify(auditEvents).includes(provider.encrypted_api_key), false);
});

test("records credential rotation as a separate audit event", async () => {
  const { auditEvents, controller } = setup();
  await controller.save({ params: { providerId: "8" }, body: { apiKey: "first-secret" }, user: { id: 1 } }, response());
  await controller.save({ params: { providerId: "8" }, body: { apiKey: "second-secret" }, user: { id: 1 } }, response());
  assert.equal(auditEvents.length, 2);
  assert.equal(auditEvents[1].action, "PROVIDER_CREDENTIAL_ROTATED");
  assert.equal(auditEvents[1].metadata.previouslyConfigured, true);
});

test("rolls back credential changes when the audit write fails", async () => {
  const { provider } = setup();
  const controller = createProviderCredentialController({
    models: { AIProvider: { findByPk: async () => provider } },
    encryptionKey: key,
    auditLogger: async () => { throw new Error("Supabase unavailable"); },
  });
  await assert.rejects(
    controller.save({ params: { providerId: "8" }, body: { apiKey: "new-secret" } }, response()),
    { code: "PROVIDER_CREDENTIAL_AUDIT_FAILED", status: 503 },
  );
  assert.equal(provider.encrypted_api_key, null);
  assert.equal(provider.encryption_iv, null);
  assert.equal(provider.encryption_auth_tag, null);
});

test("fails closed when audit storage is unavailable before changing credentials", async () => {
  const { provider } = setup();
  const controller = createProviderCredentialController({
    models: { AIProvider: { findByPk: async () => provider } },
    encryptionKey: key,
  });
  await assert.rejects(
    controller.save({ params: { providerId: "8" }, body: { apiKey: "new-secret" } }, response()),
    { code: "PROVIDER_CREDENTIAL_AUDIT_UNAVAILABLE", status: 503 },
  );
  assert.equal(provider.encrypted_api_key, null);
});

test("audits credential clearing without exposing ciphertext", async () => {
  const { auditEvents, controller } = setup();
  await controller.save({ params: { providerId: "8" }, body: { apiKey: "secret" } }, response());
  const result = response();
  await controller.clear({ params: { providerId: "8" }, user: { id: 1 } }, result);
  assert.equal(auditEvents.at(-1).action, "PROVIDER_CREDENTIAL_CLEARED");
  assert.equal(auditEvents.at(-1).metadata.configured, false);
  assert.equal(result.body.changed, true);
});
