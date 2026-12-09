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
  return { provider, controller: createProviderCredentialController({ models, encryptionKey: key }) };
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
