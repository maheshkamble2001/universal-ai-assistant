import test from "node:test";
import assert from "node:assert/strict";
import { createManagedAIModelsController } from "./createManagedAIModelsController.js";

function res() { return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } }; }
function modelRecord(values = {}) {
  return { id: 4, provider_id: 2, model_key: "claude-haiku-5-5", display_name: "Claude Haiku 5.5", version_label: null, configuration_json: "{}", is_enabled: 0, last_test_status: "unknown", last_tested_at: null, last_response_ms: null, created_at: "now", updated_at: "now", ...values,
    async update(changes) { Object.assign(this, changes); }, toJSON() { return { ...this }; } };
}
function setup() {
  const records = [modelRecord()];
  const providers = [{ id: 2, name: "Anthropic", slug: "anthropic", toJSON() { return { id: this.id, name: this.name, slug: this.slug }; } }];
  const models = {
    AIProvider: {
      findByPk: async (id) => providers.find((p) => p.id === id) || null,
      findAll: async () => providers,
      findOne: async ({ where }) => providers.find((p) => p.slug === where.slug) || null,
      create: async (data) => { const item = { id: 3, ...data, encrypted_api_key: "ciphertext", encryption_iv: "iv", encryption_auth_tag: "tag", toJSON() { return { ...this }; } }; providers.push(item); return item; },
    },
    AIModel: {
      findByPk: async (id) => records.find((m) => m.id === id) || null,
      findOne: async ({ where }) => records.find((m) => m.provider_id === where.provider_id && m.model_key === where.model_key) || null,
      findAll: async () => records,
      findAndCountAll: async () => ({ rows: records, count: records.length }),
      create: async (data) => { const item = modelRecord({ ...data, id: 5 }); records.push(item); return item; },
    },
    AIModelTestLog: { findAll: async () => [] },
  };
  return { controller: createManagedAIModelsController({ models }), records };
}

test("lists persisted models with provider metadata and pagination", async () => {
  const { controller } = setup(); const response = res();
  await controller.listModels({ query: {} }, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data[0].providerName, "Anthropic");
  assert.equal(response.body.meta.total, 1);
});

test("creates a managed model disabled by default", async () => {
  const { controller } = setup(); const response = res();
  await controller.createModel({ body: { providerId: 2, modelKey: "new-model", displayName: "New Model", configuration: { temperature: 0.2 } }, user: { id: 1 } }, response);
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.data.enabled, false);
});

test("rejects duplicate provider/model keys", async () => {
  const { controller } = setup(); const response = res();
  await assert.rejects(controller.createModel({ body: { providerId: 2, modelKey: "claude-haiku-5-5", displayName: "Duplicate" } }, response), { code: "AI_MODEL_ALREADY_EXISTS", status: 409 });
});

test("rejects credentials inside model configuration", async () => {
  const { controller } = setup(); const response = res();
  await assert.rejects(controller.createModel({ body: { providerId: 2, modelKey: "safe", displayName: "Safe", configuration: { apiKey: "must-not-store" } } }, response), { code: "MODEL_CONFIGURATION_CONTAINS_SECRET", status: 400 });
});

test("enables/disables a model without deleting it", async () => {
  const { controller, records } = setup(); const response = res();
  await controller.setModelEnabled({ params: { modelId: "4" }, body: { enabled: true } }, response);
  assert.equal(records[0].is_enabled, 1);
  assert.equal(response.body.data.enabled, true);
});

test("creates provider records disabled and never returns encrypted credential columns", async () => {
  const { controller } = setup(); const response = res();
  await controller.createProvider({ body: { name: "New Provider", slug: "new-provider", baseUrl: "https://api.example.com/v1/" }, user: { id: 1 } }, response);
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.data.is_enabled, 0);
  assert.equal("encrypted_api_key" in response.body.data, false);
  assert.equal("encryption_iv" in response.body.data, false);
});

test("redacts sensitive nested keys from persisted model configuration responses", async () => {
  const { controller, records } = setup();
  records[0].configuration_json = JSON.stringify({ temperature: 0.2, nested: { apiKey: "secret-value" } });
  const response = res();
  await controller.listModels({ query: {} }, response);
  assert.equal(response.body.data[0].configuration.nested.apiKey, "[REDACTED]");
});


test("Master Admin provider activation updates only the enabled flag", async () => {
  const updates = [];
  const provider = {
    id: 17, name: "DeepSeek", slug: "deepseek", is_enabled: 0,
    update: async (changes) => { updates.push(changes); Object.assign(provider, changes); },
    toJSON() { return { id: this.id, name: this.name, slug: this.slug, is_enabled: this.is_enabled }; },
  };
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { findByPk: async (id) => id === 17 ? provider : null },
      AIModel: { findAll: async () => [{ id: 5, last_test_status: "passed" }] },
      AIModelTestLog: {},
    },
    auditLogger: async (event) => { updates.push({ audit: event }); },
  });
  const response = res();
  await controller.setProviderEnabled({ params: { providerId: "17" }, body: { enabled: true }, user: { id: 1 } }, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.is_enabled, 1);
  assert.equal(updates[0].is_enabled, 1);
  assert.equal(updates[1].audit.action, "PROVIDER_ACTIVATED");
  assert.equal(updates[1].audit.actorUserId, 1);
  assert.equal(response.body.auditRecorded, true);
});


test("provider activation is blocked until an enabled model has passed a connection test", async () => {
  const provider = {
    id: 18, name: "OpenAI", slug: "openai", is_enabled: 0,
    update: async (changes) => Object.assign(provider, changes),
    toJSON() { return { id: this.id, name: this.name, slug: this.slug, is_enabled: this.is_enabled }; },
  };
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { findByPk: async () => provider },
      AIModel: { findAll: async () => [{ id: 6, last_test_status: "failed" }] },
      AIModelTestLog: {},
    },
    auditLogger: async () => {},
  });
  await assert.rejects(
    controller.setProviderEnabled({ params: { providerId: "18" }, body: { enabled: true } }, res()),
    { code: "AI_PROVIDER_REQUIRES_TESTED_ENABLED_MODEL", status: 409 },
  );
  assert.equal(provider.is_enabled, 0);
});


test("provider state is rolled back when the audit write fails", async () => {
  const provider = {
    id: 19, name: "Groq", slug: "groq", is_enabled: 0,
    update: async (changes) => Object.assign(provider, changes),
    toJSON() { return { id: this.id, name: this.name, slug: this.slug, is_enabled: this.is_enabled }; },
  };
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { findByPk: async () => provider },
      AIModel: { findAll: async () => [{ id: 7, last_test_status: "passed" }] },
      AIModelTestLog: {},
    },
    auditLogger: async () => { throw new Error("Supabase write failed"); },
  });
  await assert.rejects(
    controller.setProviderEnabled({ params: { providerId: "19" }, body: { enabled: true } }, res()),
    { code: "PROVIDER_ACTIVATION_AUDIT_FAILED", status: 503 },
  );
  assert.equal(provider.is_enabled, 0);
});

test("provider activation fails closed when Supabase audit storage is unavailable", async () => {
  const provider = { id: 20, is_enabled: 0 };
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { findByPk: async () => provider },
      AIModel: { findAll: async () => [{ id: 8, last_test_status: "passed" }] },
      AIModelTestLog: {},
    },
  });
  await assert.rejects(
    controller.setProviderEnabled({ params: { providerId: "20" }, body: { enabled: true } }, res()),
    { code: "PROVIDER_ACTIVATION_AUDIT_UNAVAILABLE", status: 503 },
  );
  assert.equal(provider.is_enabled, 0);
});


test("lists provider activation audit history with parsed safe metadata", async () => {
  const provider = { id: 21, name: "Anthropic", slug: "anthropic" };
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { findByPk: async () => provider },
      AIModel: {},
      AIModelTestLog: {},
    },
    auditModel: {
      findAll: async (options) => {
        assert.deepEqual(options.where, { entity_type: "AI_PROVIDER", entity_id: "21" });
        assert.equal(options.limit, 10);
        return [{
          id: 31, actor_user_id: 1, action: "PROVIDER_ACTIVATED", outcome: "SUCCESS",
          metadata_json: JSON.stringify({ providerSlug: "anthropic", enabled: true, apiKey: "do-not-show" }),
          created_at: "2026-12-09T10:00:00.000Z",
        }];
      },
    },
  });
  const response = res();
  await controller.listProviderActivationHistory({ params: { providerId: "21" }, query: { limit: "10" } }, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data[0].action, "PROVIDER_ACTIVATED");
  assert.equal(response.body.data[0].metadata.apiKey, "[REDACTED]");
});
