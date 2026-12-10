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
  const transaction = { finished: false, async commit() { this.finished = "commit"; }, async rollback() { this.finished = "rollback"; } };
  const sequelize = { async transaction() { return transaction; } };
  const testLogs = [];
  const providers = [{ id: 2, name: "Anthropic", slug: "anthropic", toJSON() { return { id: this.id, name: this.name, slug: this.slug }; } }];
  const models = {
    AIProvider: {
      sequelize,
      findByPk: async (id) => providers.find((p) => p.id === id) || null,
      findAll: async () => providers,
      findOne: async ({ where }) => providers.find((p) => p.slug === where.slug) || null,
      create: async (data) => { const item = { id: 3, ...data, encrypted_api_key: "ciphertext", encryption_iv: "iv", encryption_auth_tag: "tag", toJSON() { return { ...this }; } }; providers.push(item); return item; },
    },
    AIModel: {
      sequelize,
      findByPk: async (id) => records.find((m) => m.id === id) || null,
      findOne: async ({ where }) => records.find((m) => m.provider_id === where.provider_id && m.model_key === where.model_key) || null,
      findAll: async () => records,
      findAndCountAll: async () => ({ rows: records, count: records.length }),
      create: async (data) => { const item = modelRecord({ ...data, id: 5 }); records.push(item); return item; },
    },
    AIModelTestLog: { findAll: async () => testLogs, create: async (data) => { const item = { id: testLogs.length + 1, ...data }; testLogs.push(item); return item; } },
  };
  return { controller: createManagedAIModelsController({ models }), records, providers, transaction, models, testLogs };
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


test("returns a safe provider health summary with healthy, unhealthy and untested model counts", async () => {
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { findAll: async () => [
        { id: 1, name: "Gemini", slug: "gemini" },
        { id: 2, name: "Groq", slug: "groq" },
      ] },
      AIModel: { findAll: async () => [
        { id: 11, provider_id: 1, model_key: "gemini-flash", display_name: "Gemini Flash", last_test_status: "passed", last_tested_at: "2026-12-09T10:00:00.000Z", last_response_ms: 420 },
        { id: 12, provider_id: 1, model_key: "gemini-pro", display_name: "Gemini Pro", last_test_status: "failed", last_tested_at: "2026-12-09T11:00:00.000Z", last_response_ms: null },
        { id: 13, provider_id: 2, model_key: "llama", display_name: "Llama", last_test_status: "unknown", last_tested_at: null, last_response_ms: null },
      ] },
      AIModelTestLog: {},
    },
  });
  const response = res();
  await controller.getHealthSummary({}, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.status, "DEGRADED");
  assert.deepEqual(response.body.data.totals, { providers: 2, models: 3, healthy: 1, unhealthy: 1, untested: 1 });
  assert.equal(response.body.data.lastCheckedAt, "2026-12-09T11:00:00.000Z");
  assert.equal(response.body.data.providers[0].modelDetails[0].status, "HEALTHY");
  assert.equal("encrypted_api_key" in response.body.data.providers[0], false);
});

test("includes scheduler execution history without mixing it with per-model status", async () => {
  const execution = {
    enabled: true,
    nextRunAt: "2026-12-09T12:15:00.000Z",
    activeRun: null,
    lastRun: {
      status: "completed",
      startedAt: "2026-12-09T12:00:00.000Z",
      finishedAt: "2026-12-09T12:00:08.000Z",
      tested: 4, succeeded: 3, failed: 1, skipped: 0,
    },
  };
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { findAll: async () => [] },
      AIModel: {},
      AIModelTestLog: {},
    },
    getHealthExecutionStatus: async () => execution,
  });
  const response = res();
  await controller.getHealthSummary({}, response);
  assert.equal(response.body.data.execution.enabled, true);
  assert.equal(response.body.data.execution.lastRun.tested, 4);
  assert.equal(response.body.data.execution.lastRun.failed, 1);
  assert.equal(response.body.data.execution.nextRunAt, execution.nextRunAt);
});

test("returns provider usage telemetry for the requested bounded window", async () => {
  let requestedDays = null;
  const controller = createManagedAIModelsController({
    models: { AIProvider: {}, AIModel: {}, AIModelTestLog: {} },
    usageTelemetry: { getSummary: async ({ days }) => {
      requestedDays = days;
      return { available: true, days, totals: { requests: 12, succeeded: 10, failed: 2, rateLimited: 1, inputTokens: 300, outputTokens: 500, averageLatencyMs: 240 }, providers: [] };
    } },
  });
  const response = res();
  await controller.getUsageSummary({ query: { days: "14" } }, response);
  assert.equal(response.statusCode, 200);
  assert.equal(requestedDays, 14);
  assert.equal(response.body.data.totals.requests, 12);
  assert.equal(response.body.data.totals.rateLimited, 1);
});

test("returns an explicit empty state when no providers are active", async () => {
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { findAll: async () => [] },
      AIModel: {},
      AIModelTestLog: {},
    },
  });
  const response = res();
  await controller.getHealthSummary({}, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.status, "NO_ACTIVE_PROVIDERS");
  assert.equal(response.body.data.totals.models, 0);
});

test("returns runtime provider/model mapping diagnostics", async () => {
  const runtimeMapping = {
    getSummary: async () => ({
      providers: [{ id: 1, slug: "openai", name: "OpenAI", enabled: true, runtimeAdapterRegistered: true }],
      totals: { total: 2, eligible: 1, RUNTIME_MODEL_MISSING: 1 },
      mappings: [
        { modelId: 11, providerId: "openai", modelKey: "gpt-4.1-mini", status: "ELIGIBLE", eligible: true },
        { modelId: 12, providerId: "openai", modelKey: "unknown", status: "RUNTIME_MODEL_MISSING", eligible: false, reason: "Exact key missing" },
      ],
    }),
  };
  const controller = createManagedAIModelsController({
    models: { AIProvider: {}, AIModel: {}, AIModelTestLog: {} },
    runtimeMapping,
  });
  const response = res();
  await controller.getRuntimeMappingSummary({}, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.totals.eligible, 1);
  assert.equal(response.body.data.mappings[1].status, "RUNTIME_MODEL_MISSING");
});

test("returns a controlled unavailable response when runtime mapping is not initialized", async () => {
  const controller = createManagedAIModelsController({
    models: { AIProvider: {}, AIModel: {}, AIModelTestLog: {} },
  });
  const response = res();
  await controller.getRuntimeMappingSummary({}, response);
  assert.equal(response.statusCode, 503);
  assert.equal(response.body.code, "RUNTIME_MODEL_MAPPING_UNAVAILABLE");
});

test("returns provider quota summary from the configured quota service", async () => {
  const { controller } = setup();
  const quotaService = { getSummary: async () => ({
    checkedAt: "2026-12-09T10:00:00.000Z",
    totals: { total: 1, AVAILABLE: 1 },
    providers: [{ providerId: "deepseek", status: "AVAILABLE", balances: [{ currency: "USD", totalBalance: 12.5 }] }],
  }) };
  const quotaController = createManagedAIModelsController({
    models: {
      AIProvider: { findByPk: async () => null, findAll: async () => [] },
      AIModel: { findByPk: async () => null, findAll: async () => [] },
      AIModelTestLog: {},
    },
    quotaService,
  });
  const response = res();
  await quotaController.getQuotaSummary({}, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.providers[0].balances[0].totalBalance, 12.5);
});

test("returns a controlled unavailable response when quota monitoring is not configured", async () => {
  const { controller } = setup();
  const response = res();
  await controller.getQuotaSummary({}, response);
  assert.equal(response.statusCode, 503);
  assert.equal(response.body.code, "PROVIDER_QUOTA_UNAVAILABLE");
});

test("passes a validated and capped reporting period to the quota service", async () => {
  const periods = [];
  const quotaController = createManagedAIModelsController({
    models: {
      AIProvider: { findByPk: async () => null, findAll: async () => [] },
      AIModel: { findByPk: async () => null, findAll: async () => [] },
      AIModelTestLog: {},
    },
    quotaService: { getSummary: async ({ periodDays }) => { periods.push(periodDays); return { periodDays, providers: [] }; } },
  });
  const response = res();
  await quotaController.getQuotaSummary({ query: { days: "60" } }, response);
  assert.equal(response.body.data.periodDays, 30);
  assert.deepEqual(periods, [30]);
  const defaultResponse = res();
  await quotaController.getQuotaSummary({ query: {} }, defaultResponse);
  assert.equal(defaultResponse.body.data.periodDays, 7);
  assert.deepEqual(periods, [30, 7]);
});

test("syncs runtime catalogue models into managed models disabled and preserves existing records", async () => {
  const { records, providers, transaction } = setup();
  const runtimeRegistry = {
    listProviders: () => [{ id: "anthropic", name: "Anthropic" }],
    listModels: ({ providerId }) => {
      assert.equal(providerId, "anthropic");
      return [
        { providerId: "anthropic", key: "claude-haiku-5-5", name: "Claude Haiku 5.5", modelId: "claude-haiku-5-5", capability: "chat-completion", modality: ["text"], tier: "fast", status: "CATALOGUED" },
        { providerId: "anthropic", key: "claude-sonnet-new", name: "Claude Sonnet New", modelId: "claude-sonnet-new", capability: "chat-completion", modality: ["text"], status: "CATALOGUED" },
      ];
    },
  };
  const { controller } = setup();
  // Rebuild the controller with the same storage doubles and runtime registry.
  const sequelize = { async transaction() { return transaction; } };
  providers[0].sequelize = sequelize;
  const models = {
    AIProvider: { sequelize, findByPk: async () => providers[0] },
    AIModel: {
      sequelize,
      findAll: async () => records,
      create: async (values) => { const item = modelRecord({ ...values, id: 88 }); records.push(item); return item; },
    },
    AIModelTestLog: {},
  };
  const synced = createManagedAIModelsController({ models, runtimeRegistry });
  const response = res();
  await synced.syncRuntimeModels({ params: { providerId: "2" }, user: { id: 1 } }, response);
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.data.discovered, 2);
  assert.equal(response.body.data.created, 1);
  assert.equal(response.body.data.skippedExisting, 1);
  assert.equal(records.length, 2);
  assert.equal(records[1].model_key, "claude-sonnet-new");
  assert.equal(records[1].is_enabled, 0);
  assert.equal(records[1].last_test_status, "unknown");
  assert.equal(JSON.parse(records[1].configuration_json).runtime.capability, "chat-completion");
  assert.equal(transaction.finished, "commit");
});

test("runtime model sync rejects providers without an installed adapter", async () => {
  const { providers, records } = setup();
  const sequelize = { async transaction() { throw new Error("must not start transaction"); } };
  providers[0].sequelize = sequelize;
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { sequelize, findByPk: async () => providers[0] },
      AIModel: { sequelize, findAll: async () => records, create: async () => { throw new Error("must not create"); } },
      AIModelTestLog: {},
    },
    runtimeRegistry: { listProviders: () => [], listModels: () => [] },
  });
  await assert.rejects(
    controller.syncRuntimeModels({ params: { providerId: "2" } }, res()),
    { code: "RUNTIME_ADAPTER_NOT_INSTALLED", status: 409 },
  );
  assert.equal(records.length, 1);
});

test("runtime model sync rolls back when a model insert fails", async () => {
  const provider = { id: 2, name: "Anthropic", slug: "anthropic" };
  const transaction = { finished: false, async commit() { this.finished = "commit"; }, async rollback() { this.finished = "rollback"; } };
  const sequelize = { async transaction() { return transaction; } };
  const controller = createManagedAIModelsController({
    models: {
      AIProvider: { sequelize, findByPk: async () => provider },
      AIModel: { sequelize, findAll: async () => [], create: async () => { throw new Error("insert failed"); } },
      AIModelTestLog: {},
    },
    runtimeRegistry: {
      listProviders: () => [{ id: "anthropic" }],
      listModels: () => [{ key: "claude-sonnet-new", name: "Claude Sonnet New", capability: "chat-completion" }],
    },
  });
  await assert.rejects(controller.syncRuntimeModels({ params: { providerId: "2" } }, res()), /insert failed/);
  assert.equal(transaction.finished, "rollback");
});

test("tests a runtime model connection, validates capabilities and persists a safe passing result", async () => {
  const { models, records, testLogs } = setup();
  records[0].configuration_json = JSON.stringify({ runtime: { capability: "chat-completion", modality: ["text"] } });
  const runtimeRegistry = {
    getModel: (providerId, modelKey) => {
      assert.equal(providerId, "anthropic");
      assert.equal(modelKey, "claude-haiku-5-5");
      return { capability: "chat-completion", modality: ["text"] };
    },
    testModel: async () => ({ success: true, code: "CONNECTION_OK", latencyMs: 123, details: { apiKey: "must-not-be-returned" } }),
  };
  const controller = createManagedAIModelsController({ models, runtimeRegistry });
  const response = res();
  await controller.testModelConnection({ params: { modelId: "4" }, user: { id: 1 } }, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.test.success, true);
  assert.equal(response.body.data.capability.compatible, true);
  assert.equal(records[0].last_test_status, "passed");
  assert.equal(records[0].last_response_ms, 123);
  assert.equal(testLogs.length, 1);
  assert.equal(testLogs[0].success, 1);
  assert.equal(testLogs[0].tested_by, 1);
  assert.equal(JSON.stringify(response.body).includes("must-not-be-returned"), false);
});

test("blocks connection test when managed and runtime capabilities do not match", async () => {
  const { models, records, testLogs } = setup();
  records[0].configuration_json = JSON.stringify({ runtime: { capability: "embedding", modality: ["text"] } });
  let runtimeTestCalled = false;
  const controller = createManagedAIModelsController({
    models,
    runtimeRegistry: {
      getModel: () => ({ capability: "chat-completion", modality: ["text"] }),
      testModel: async () => { runtimeTestCalled = true; return { success: true, latencyMs: 10 }; },
    },
  });
  const response = res();
  await controller.testModelConnection({ params: { modelId: "4" } }, response);
  assert.equal(response.body.data.test.code, "MODEL_CAPABILITY_MISMATCH");
  assert.equal(response.body.data.test.success, false);
  assert.equal(runtimeTestCalled, false);
  assert.equal(records[0].last_test_status, "failed");
  assert.equal(testLogs[0].success, 0);
});

test("records a failed connection test with classified provider error", async () => {
  const { models, records, testLogs } = setup();
  records[0].configuration_json = JSON.stringify({ runtime: { capability: "chat-completion" } });
  const controller = createManagedAIModelsController({
    models,
    runtimeRegistry: {
      getModel: () => ({ capability: "chat-completion", modality: ["text"] }),
      testModel: async () => ({ success: false, code: "RATE_LIMITED", statusCode: 429, latencyMs: 55, message: "sensitive apiKey=do-not-store" }),
    },
  });
  const response = res();
  await controller.testModelConnection({ params: { modelId: "4" } }, response);
  assert.equal(response.body.data.test.code, "RATE_LIMITED");
  assert.equal(records[0].last_test_status, "failed");
  assert.equal(testLogs[0].success, 0);
  assert.equal(testLogs[0].message.includes("do-not-store"), false);
});

test("marks missing runtime models as failed without invoking provider API", async () => {
  const { models, records, testLogs } = setup();
  const controller = createManagedAIModelsController({
    models,
    runtimeRegistry: { getModel: () => null, testModel: async () => { throw new Error("must not run"); } },
  });
  const response = res();
  await controller.testModelConnection({ params: { modelId: "4" } }, response);
  assert.equal(response.body.data.test.code, "RUNTIME_MODEL_MISSING");
  assert.equal(records[0].last_test_status, "failed");
  assert.equal(testLogs.length, 1);
});
