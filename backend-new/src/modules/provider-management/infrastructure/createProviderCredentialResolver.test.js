import test from "node:test";
import assert from "node:assert/strict";
import { createProviderCredentialResolver } from "./createProviderCredentialResolver.js";
import { encryptProviderCredential } from "./providerCredentialCrypto.js";

const key = Buffer.alloc(32, 9);

test("resolves and decrypts a managed provider credential", async () => {
  const encrypted = encryptProviderCredential("db-secret", key, "anthropic");
  const resolver = createProviderCredentialResolver({
    AIProvider: { findOne: async () => ({ slug: "anthropic", encrypted_api_key: encrypted.ciphertext, encryption_iv: encrypted.iv, encryption_auth_tag: encrypted.authTag }) },
    encryptionKey: key,
  });
  assert.deepEqual(await resolver.resolve("anthropic", ["ANTHROPIC_API_KEY"]), { value: "db-secret", source: "database" });
});

test("falls back to environment when no database credential exists", async () => {
  const resolver = createProviderCredentialResolver({
    AIProvider: { findOne: async () => ({ slug: "anthropic" }) },
    encryptionKey: key,
    env: { ANTHROPIC_API_KEY: "env-secret" },
  });
  assert.deepEqual(await resolver.resolve("anthropic", ["ANTHROPIC_API_KEY"]), { value: "env-secret", source: "ANTHROPIC_API_KEY" });
});

test("returns no credential when neither database nor environment has one", async () => {
  const resolver = createProviderCredentialResolver({
    AIProvider: { findOne: async () => null }, encryptionKey: key, env: {},
  });
  assert.deepEqual(await resolver.resolve("anthropic", ["ANTHROPIC_API_KEY"]), { value: null, source: null });
});

test("does not silently fall back when an encrypted database credential cannot be decrypted", async () => {
  const encrypted = encryptProviderCredential("db-secret", key, "anthropic");
  const resolver = createProviderCredentialResolver({
    AIProvider: { findOne: async () => ({ slug: "anthropic", encrypted_api_key: encrypted.ciphertext, encryption_iv: encrypted.iv, encryption_auth_tag: encrypted.authTag }) },
    encryptionKey: Buffer.alloc(32, 2),
    env: { ANTHROPIC_API_KEY: "fallback-secret" },
  });
  await assert.rejects(resolver.resolve("anthropic", ["ANTHROPIC_API_KEY"]));
});

test("resolves separate encrypted organization reporting credentials before environment fallback", async () => {
  const encrypted = encryptProviderCredential("org-admin-secret", key, "openai-admin-reporting");
  const resolver = createProviderCredentialResolver({
    AIProvider: { findOne: async () => null },
    AIProviderReportingCredential: { findByPk: async () => ({
      provider_slug: "openai", encrypted_api_key: encrypted.ciphertext,
      encryption_iv: encrypted.iv, encryption_auth_tag: encrypted.authTag,
    }) },
    encryptionKey: key,
    env: { OPENAI_ADMIN_API_KEY: "fallback-admin-secret" },
  });
  assert.deepEqual(await resolver.resolveReporting("openai", ["OPENAI_ADMIN_API_KEY"]), {
    value: "org-admin-secret", source: "database",
  });
});

test("uses the dedicated reporting environment fallback only when no database reporting key exists", async () => {
  const resolver = createProviderCredentialResolver({
    AIProvider: { findOne: async () => null },
    AIProviderReportingCredential: { findByPk: async () => null },
    encryptionKey: key,
    env: { OPENAI_API_KEY: "inference-key", OPENAI_ADMIN_API_KEY: "admin-fallback" },
  });
  assert.deepEqual(await resolver.resolveReporting("openai", ["OPENAI_ADMIN_API_KEY"]), {
    value: "admin-fallback", source: "OPENAI_ADMIN_API_KEY",
  });
});
