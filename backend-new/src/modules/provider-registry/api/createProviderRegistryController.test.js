import test from "node:test";
import assert from "node:assert/strict";
import { createProviderRegistryController } from "./createProviderRegistryController.js";

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}
function row(values) {
  return { ...values, toJSON() { return { ...values }; }, async update(changes) { Object.assign(values, changes); Object.assign(this, changes); } };
}
function setup(mainAIServiceOverride = null, runtimeRegistry = null) {
  let storedRun;
  const savedProviders = [];
  const tx = { finished: false, async commit() { this.finished = "commit"; }, async rollback() { this.finished = "rollback"; } };
  const Provider = {
    sequelize: { async transaction() { return tx; } },
    async findAll() { return savedProviders; },
    async findOne({ where }) { return savedProviders.find((item) => where.id ? item.id === where.id && item.owner_user_id === where.owner_user_id : item.slug === where.slug && item.owner_user_id === where.owner_user_id) || null; },
    async create(values) { const item = row(values); savedProviders.push(item); return item; },
  };
  const GenerationRun = {
    async create(values) { storedRun = row(values); return storedRun; },
    async findByPk() { return storedRun; },
  };
  const managedProviders = [];
  const ManagedAIProvider = {
    sequelize: Provider.sequelize,
    async findOne({ where }) { return managedProviders.find((item) => item.slug === where.slug) || null; },
    async create(values) { const item = row({ id: managedProviders.length + 41, ...values }); managedProviders.push(item); return item; },
  };
  const mainAIService = mainAIServiceOverride || { async generate() { return { provider: "Google Gemini", model: "test-model", reply: JSON.stringify({ providers: [{
    name: "Example AI", slug: "example-ai", company: "Example Inc", providerType: "cloud",
    description: "AI platform", websiteUrl: "https://example.com", documentationUrl: "https://docs.example.com",
  }] }) }; } };
  return { controller: createProviderRegistryController({ models: { ProviderRegistry: Provider, ProviderRegistryRegenerationRun: GenerationRun }, mainAIService, runtimeRegistry, managedModels: { AIProvider: ManagedAIProvider } }), savedProviders, managedProviders, getRun: () => storedRun, tx };
}

test("AI discovery saves a reviewable preview, then Apply persists provider without activation", async () => {
  const { controller, savedProviders, getRun, tx } = setup();
  const previewResponse = response();
  await controller.generatePreview({ auth: { userId: 7 }, body: { scope: "Find cloud AI providers" } }, previewResponse);
  assert.equal(previewResponse.statusCode, 200);
  assert.equal(previewResponse.body.data.add.length, 1);
  assert.equal(getRun().status, "PREVIEW");
  assert.equal(savedProviders.length, 0);

  const applyResponse = response();
  await controller.applyPreview({ auth: { userId: 7 }, params: { previewId: getRun().id } }, applyResponse);
  assert.equal(applyResponse.statusCode, 200);
  assert.equal(savedProviders.length, 1);
  assert.equal(savedProviders[0].lifecycle_status, "REVIEW");
  assert.equal(savedProviders[0].source_verification_status, "UNVERIFIED");
  assert.equal(getRun().status, "APPLIED");
  assert.equal(tx.finished, "commit");
});

test("AI discovery rejects empty scope without calling Main AI", async () => {
  let called = false;
  const models = {
    ProviderRegistry: { findAll: async () => [] },
    ProviderRegistryRegenerationRun: { create: async () => ({}) },
  };
  const controller = createProviderRegistryController({ models, mainAIService: { generate: async () => { called = true; return {}; } } });
  const res = response();
  await controller.generatePreview({ auth: { userId: 7 }, body: { scope: " " } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(called, false);
});

test("manual provider creation stores a review-only registry record", async () => {
  const { controller, savedProviders } = setup();
  const res = response();
  await controller.create({ auth: { userId: 7 }, body: { name: "Manual AI", slug: "manual-ai", providerType: "local" } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(savedProviders[0].created_by, 7);
  assert.equal(savedProviders[0].lifecycle_status, "REVIEW");
});

test("provider list supports search, provider type filters and bounded pagination", async () => {
  const { controller, savedProviders } = setup();
  for (const [name, slug, provider_type] of [
    ["Alpha AI", "alpha-ai", "cloud"],
    ["Beta Local", "beta-local", "local"],
    ["Gamma AI", "gamma-ai", "cloud"],
  ]) {
    savedProviders.push(row({ id: slug, owner_user_id: null, name, slug, provider_type, lifecycle_status: "REVIEW" }));
  }
  const res = response();
  await controller.list({ query: { search: "ai", providerType: "cloud", page: "2", limit: "1" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.meta.total, 2);
  assert.equal(res.body.meta.page, 2);
  assert.equal(res.body.meta.limit, 1);
  assert.equal(res.body.meta.pages, 2);
  assert.equal(res.body.data.length, 1);
  assert.equal(res.body.data[0].slug, "gamma-ai");
});

test("manual provider creation rejects duplicate slugs with conflict", async () => {
  const { controller, savedProviders } = setup();
  savedProviders.push(row({ id: "existing", owner_user_id: null, slug: "taken", name: "Existing", lifecycle_status: "REVIEW" }));
  const res = response();
  await controller.create({ auth: { userId: 7 }, body: { name: "Taken Provider", slug: "taken" } }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.code, "PROVIDER_SLUG_ALREADY_EXISTS");
  assert.equal(savedProviders.length, 1);
});


test("AI discovery accepts JSON wrapped in prose or a Markdown code fence", async () => {
  const payload = {
    providers: [{
      name: "Wrapped AI", slug: "wrapped-ai", company: "Wrapped Inc",
      providerType: "cloud", description: "A wrapped response",
      websiteUrl: "", documentationUrl: "",
    }],
  };
  const { controller, getRun } = setup({
    async generate() {
      return { provider: "Anthropic Claude", model: "claude-haiku-5-5", reply: "Here is the result:\n```json\n" + JSON.stringify(payload) + "\n```\n" };
    },
  });
  const res = response();
  await controller.generatePreview({ auth: { userId: 7 }, body: { scope: "Find cloud AI providers" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.add[0].slug, "wrapped-ai");
  assert.equal(getRun().status, "PREVIEW");
});

test("AI discovery retries once when the first response is malformed", async () => {
  let calls = 0;
  const { controller, getRun, savedProviders } = setup({
    async generate() {
      calls += 1;
      if (calls === 1) return { reply: '{"providers":[{"name":"unfinished"' };
      return { provider: "Anthropic Claude", model: "claude-haiku-5-5", reply: JSON.stringify({ providers: [{
        name: "Retry AI", slug: "retry-ai", providerType: "cloud",
        description: "Recovered after retry", websiteUrl: "", documentationUrl: "",
      }] }) };
    },
  });
  const res = response();
  await controller.generatePreview({ auth: { userId: 7 }, body: { scope: "Find cloud AI providers" } }, res);
  assert.equal(calls, 2);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.add[0].slug, "retry-ai");
  assert.equal(savedProviders.length, 0);
  assert.equal(getRun().status, "PREVIEW");
});

test("AI discovery saves nothing when both JSON attempts are malformed", async () => {
  let calls = 0;
  const { controller, getRun, savedProviders } = setup({
    async generate() { calls += 1; return { reply: '{"providers": [' }; },
  });
  const res = response();
  await controller.generatePreview({ auth: { userId: 7 }, body: { scope: "Find cloud AI providers" } }, res);
  assert.equal(calls, 2);
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.code, "AI_PROVIDER_PROPOSAL_INVALID");
  assert.match(res.body.message, /malformed JSON twice/i);
  assert.equal(getRun(), undefined);
  assert.equal(savedProviders.length, 0);
});


test("AI discovery preview reports whether each suggested provider has an installed runtime adapter", async () => {
  const runtimeRegistry = {
    listProviders: () => [{ id: "example-ai", name: "Example Runtime Adapter" }],
    listModels: () => [
      { providerId: "example-ai", key: "example-chat", capability: "chat-completion" },
      { providerId: "example-ai", key: "example-embed", capability: "embeddings" },
    ],
  };
  const { controller, savedProviders, getRun } = setup(null, runtimeRegistry);
  const res = response();
  await controller.generatePreview({ auth: { userId: 7 }, body: { scope: "Find cloud AI providers" } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.add[0].runtimeAdapter, {
    status: "ADAPTER_INSTALLED",
    registered: true,
    adapterName: "Example Runtime Adapter",
    modelCount: 2,
    capabilities: ["chat-completion", "embeddings"],
  });
  assert.equal(savedProviders.length, 0);
  assert.equal(getRun().status, "PREVIEW");
});

test("provider list reports adapter missing without blocking registry reads", async () => {
  const { controller, savedProviders } = setup(null, {
    listProviders: () => [],
    listModels: () => [],
  });
  savedProviders.push(row({
    id: "external", owner_user_id: null, slug: "external-ai", name: "External AI",
    provider_type: "cloud", lifecycle_status: "REVIEW",
  }));
  const res = response();
  await controller.list({ query: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data[0].runtimeAdapter.status, "ADAPTER_NOT_INSTALLED");
  assert.equal(res.body.data[0].runtimeAdapter.registered, false);
});

test("managed registration requires an installed runtime adapter", async () => {
  const { controller, savedProviders, managedProviders } = setup(null, { listProviders: () => [], listModels: () => [] });
  savedProviders.push(row({ id: "p-1", owner_user_id: null, slug: "example-ai", name: "Example AI", provider_type: "cloud", lifecycle_status: "REVIEW" }));
  const res = response();
  await controller.registerManaged({ params: { providerId: "p-1" }, auth: { userId: 7 } }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.code, "RUNTIME_ADAPTER_REQUIRED");
  assert.equal(managedProviders.length, 0);
});

test("managed registration creates a disabled provider and links registry record", async () => {
  const { controller, savedProviders, managedProviders, tx } = setup(null, {
    listProviders: () => [{ id: "example-ai", name: "Example adapter" }],
    listModels: () => [{ providerId: "example-ai", key: "example-chat", capability: "chat-completion" }],
  });
  const registryRow = row({ id: "p-1", owner_user_id: null, slug: "example-ai", name: "Example AI", provider_type: "cloud", lifecycle_status: "REVIEW", legacy_provider_id: null });
  savedProviders.push(registryRow);
  const res = response();
  await controller.registerManaged({ params: { providerId: "p-1" }, auth: { userId: 7 } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(managedProviders.length, 1);
  assert.equal(managedProviders[0].is_enabled, 0);
  assert.equal(managedProviders[0].encrypted_api_key, null);
  assert.equal(managedProviders[0].base_url, null);
  assert.equal(registryRow.legacy_provider_id, managedProviders[0].id);
  assert.equal(tx.finished, "commit");
});

test("managed registration is idempotent and preserves existing managed provider settings", async () => {
  const { controller, savedProviders, managedProviders } = setup(null, {
    listProviders: () => [{ id: "example-ai", name: "Example adapter" }],
    listModels: () => [],
  });
  savedProviders.push(row({ id: "p-1", owner_user_id: null, slug: "example-ai", name: "Example AI", provider_type: "cloud", lifecycle_status: "REVIEW", legacy_provider_id: null }));
  managedProviders.push(row({ id: 99, slug: "example-ai", name: "Existing Name", is_enabled: 1, default_model: "existing-model" }));
  const res = response();
  await controller.registerManaged({ params: { providerId: "p-1" }, auth: { userId: 7 } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.alreadyRegistered, true);
  assert.equal(managedProviders.length, 1);
  assert.equal(managedProviders[0].is_enabled, 1);
  assert.equal(managedProviders[0].default_model, "existing-model");
  assert.equal(savedProviders[0].legacy_provider_id, 99);
});
