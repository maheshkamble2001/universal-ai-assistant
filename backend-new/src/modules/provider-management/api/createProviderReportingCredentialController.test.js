import test from "node:test";
import assert from "node:assert/strict";
import { createProviderReportingCredentialController } from "./createProviderReportingCredentialController.js";
import { decryptProviderCredential } from "../infrastructure/providerCredentialCrypto.js";

const key = Buffer.alloc(32, 4);
function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}
function setup(auditLogger = async () => {}) {
  const rows = new Map();
  const model = {
    findByPk: async (slug) => rows.get(slug) || null,
    upsert: async (value) => { rows.set(value.provider_slug, { ...value, toJSON() { return { ...this }; } }); },
    destroy: async ({ where }) => rows.delete(where.provider_slug),
  };
  const controller = createProviderReportingCredentialController({ model, encryptionKey: key, auditLogger });
  return { rows, controller };
}

test("saves organization reporting keys encrypted and never returns secret material", async () => {
  const events = [];
  const { rows, controller } = setup(async (event) => events.push(event));
  const res = response();
  await controller.save({ params: { providerSlug: "openai" }, body: { apiKey: "org-secret" }, user: { id: 1 } }, res);
  const stored = rows.get("openai");
  assert.equal(res.body.data.configured, true);
  assert.notEqual(stored.encrypted_api_key, "org-secret");
  assert.equal(decryptProviderCredential({ version: 1, ciphertext: stored.encrypted_api_key, iv: stored.encryption_iv, authTag: stored.encryption_auth_tag }, key, "openai-admin-reporting"), "org-secret");
  assert.equal(JSON.stringify(res.body).includes("org-secret"), false);
  assert.equal(events[0].action, "PROVIDER_REPORTING_CREDENTIAL_SAVED");
  assert.equal(JSON.stringify(events).includes("org-secret"), false);
});

test("reports status without returning ciphertext", async () => {
  const { controller } = setup();
  const res = response();
  await controller.getStatus({ params: { providerSlug: "anthropic" } }, res);
  assert.deepEqual(res.body.data, { providerSlug: "anthropic", configured: false, credentialType: "organization-reporting", updatedAt: null });
});

test("rejects unsupported reporting provider and invalid credential", async () => {
  const { controller } = setup();
  await assert.rejects(controller.getStatus({ params: { providerSlug: "groq" } }, response()), { code: "UNSUPPORTED_REPORTING_PROVIDER", status: 400 });
  await assert.rejects(controller.save({ params: { providerSlug: "openai" }, body: { apiKey: " " } }, response()), { code: "INVALID_PROVIDER_CREDENTIAL", status: 400 });
});

test("fails closed when audit storage is unavailable", async () => {
  const { rows, controller } = setup(null);
  await assert.rejects(controller.save({ params: { providerSlug: "openai" }, body: { apiKey: "secret" } }, response()), { code: "PROVIDER_CREDENTIAL_AUDIT_UNAVAILABLE", status: 503 });
  assert.equal(rows.size, 0);
});

test("rolls back saved reporting credential when audit write fails", async () => {
  const { rows, controller } = setup(async () => { throw new Error("audit unavailable"); });
  await assert.rejects(controller.save({ params: { providerSlug: "openai" }, body: { apiKey: "secret" } }, response()), { code: "PROVIDER_CREDENTIAL_AUDIT_FAILED", status: 503 });
  assert.equal(rows.size, 0);
});

test("clears reporting credential with an audit event", async () => {
  const events = [];
  const { rows, controller } = setup(async (event) => events.push(event));
  await controller.save({ params: { providerSlug: "anthropic" }, body: { apiKey: "secret" } }, response());
  const result = response();
  await controller.clear({ params: { providerSlug: "anthropic" } }, result);
  assert.equal(rows.has("anthropic"), false);
  assert.equal(result.body.changed, true);
  assert.equal(events.at(-1).action, "PROVIDER_REPORTING_CREDENTIAL_CLEARED");
});
