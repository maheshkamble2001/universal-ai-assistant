import test from "node:test";
import assert from "node:assert/strict";
import { createProviderCredentialRotationPreview } from "./createProviderCredentialRotationPreview.js";
import { encryptProviderCredential } from "./providerCredentialCrypto.js";

const oldKey = Buffer.alloc(32, 3);
const activeKey = Buffer.alloc(32, 8);
const unknownKey = Buffer.alloc(32, 9);
const keyring = {
  active: { id: "active-2026", key: activeKey },
  previous: [{ id: "previous-2025", key: oldKey }, { id: "legacy", key: oldKey }],
};
function row(values) {
  return { ...values, toJSON() { return { ...this }; } };
}
function setup(providers = [], reporting = []) {
  return createProviderCredentialRotationPreview({
    AIProvider: { findAll: async () => providers },
    AIProviderReportingCredential: { findAll: async () => reporting },
    encryptionKeyring: keyring,
  });
}

test("previews legacy v1 and previous-key v2 credentials without exposing secrets", async () => {
  const legacy = encryptProviderCredential("provider-secret", oldKey, "anthropic");
  const previousV2 = encryptProviderCredential("reporting-secret", {
    active: { id: "previous-2025", key: oldKey }, previous: [],
  }, "openai-admin-reporting");
  const service = setup(
    [row({ id: 1, slug: "anthropic", encrypted_api_key: legacy.ciphertext, encryption_iv: legacy.iv, encryption_auth_tag: legacy.authTag })],
    [row({ provider_slug: "openai", encrypted_api_key: previousV2.ciphertext, encryption_iv: previousV2.iv, encryption_auth_tag: previousV2.authTag })],
  );
  const result = await service.preview();
  assert.deepEqual(result.summary, { total: 2, CURRENT: 0, ROTATION_REQUIRED: 2, BLOCKED: 0 });
  assert.equal(result.safeToRotate, true);
  assert.deepEqual(result.records.map((item) => item.status), ["ROTATION_REQUIRED", "ROTATION_REQUIRED"]);
  assert.equal(JSON.stringify(result).includes("provider-secret"), false);
  assert.equal(JSON.stringify(result).includes("reporting-secret"), false);
  assert.equal(JSON.stringify(result).includes(legacy.ciphertext), false);
});

test("marks active-key v2 credentials as current", async () => {
  const encrypted = encryptProviderCredential("current-secret", keyring, "anthropic");
  const service = setup([
    row({ id: 1, slug: "anthropic", encrypted_api_key: encrypted.ciphertext, encryption_iv: encrypted.iv, encryption_auth_tag: encrypted.authTag }),
  ]);
  const result = await service.preview();
  assert.deepEqual(result.summary, { total: 1, CURRENT: 1, ROTATION_REQUIRED: 0, BLOCKED: 0 });
  assert.equal(result.records[0].status, "CURRENT");
});

test("blocks credentials whose key is missing or whose encrypted fields are incomplete", async () => {
  const encrypted = encryptProviderCredential("unknown-key-secret", {
    active: { id: "unknown-2024", key: unknownKey }, previous: [],
  }, "groq");
  const service = setup([
    row({ id: 2, slug: "groq", encrypted_api_key: encrypted.ciphertext, encryption_iv: encrypted.iv, encryption_auth_tag: encrypted.authTag }),
    row({ id: 3, slug: "broken", encrypted_api_key: "v2.missing-key.AA==", encryption_iv: null, encryption_auth_tag: null }),
  ]);
  const result = await service.preview();
  assert.deepEqual(result.summary, { total: 2, CURRENT: 0, ROTATION_REQUIRED: 0, BLOCKED: 2 });
  assert.equal(result.safeToRotate, false);
  assert.equal(result.records[0].reason, "PROVIDER_CREDENTIAL_KEY_UNAVAILABLE");
  assert.equal(result.records[1].reason, "INCOMPLETE_ENCRYPTED_RECORD");
  assert.equal(JSON.stringify(result).includes("unknown-key-secret"), false);
});

test("requires both credential models and an active keyring", () => {
  assert.throws(() => createProviderCredentialRotationPreview({}), /AIProvider model/);
  assert.throws(() => createProviderCredentialRotationPreview({
    AIProvider: { findAll() {} },
  }), /AIProviderReportingCredential model/);
  assert.throws(() => createProviderCredentialRotationPreview({
    AIProvider: { findAll() {} },
    AIProviderReportingCredential: { findAll() {} },
    encryptionKeyring: null,
  }), { code: "PROVIDER_CREDENTIAL_ENCRYPTION_UNAVAILABLE", status: 503 });
});

test("generates a stable opaque plan hash and changes it when stored credential material changes", async () => {
  const first = encryptProviderCredential("first-secret", oldKey, "anthropic");
  const provider = row({
    id: 11,
    slug: "anthropic",
    encrypted_api_key: first.ciphertext,
    encryption_iv: first.iv,
    encryption_auth_tag: first.authTag,
  });
  const service = setup([provider]);
  const initial = await service.preview();
  const repeated = await service.preview();
  assert.equal(initial.planHash, repeated.planHash);
  assert.match(initial.planHash, /^[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(initial).includes(first.ciphertext), false);

  const replacement = encryptProviderCredential("replacement-secret", oldKey, "anthropic");
  provider.encrypted_api_key = replacement.ciphertext;
  provider.encryption_iv = replacement.iv;
  provider.encryption_auth_tag = replacement.authTag;
  const changed = await service.preview();
  assert.notEqual(changed.planHash, initial.planHash);
});
