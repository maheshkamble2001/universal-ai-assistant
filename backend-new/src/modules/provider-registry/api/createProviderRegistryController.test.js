import test from "node:test";
import assert from "node:assert/strict";
import { createProviderRegistryController } from "./createProviderRegistryController.js";

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}
function row(values) {
  return { ...values, toJSON() { return { ...values }; }, async update(changes) { Object.assign(values, changes); Object.assign(this, changes); } };
}
function setup() {
  let storedRun;
  const savedProviders = [];
  const tx = { finished: false, async commit() { this.finished = "commit"; }, async rollback() { this.finished = "rollback"; } };
  const Provider = {
    sequelize: { async transaction() { return tx; } },
    async findAll() { return savedProviders; },
    async findOne({ where }) { return savedProviders.find((item) => item.slug === where.slug && item.owner_user_id === where.owner_user_id) || null; },
    async create(values) { const item = row(values); savedProviders.push(item); return item; },
  };
  const GenerationRun = {
    async create(values) { storedRun = row(values); return storedRun; },
    async findByPk() { return storedRun; },
  };
  const mainAIService = { async generate() { return { provider: "Google Gemini", model: "test-model", reply: JSON.stringify({ providers: [{
    name: "Example AI", slug: "example-ai", company: "Example Inc", providerType: "cloud",
    description: "AI platform", websiteUrl: "https://example.com", documentationUrl: "https://docs.example.com",
  }] }) }; } };
  return { controller: createProviderRegistryController({ models: { ProviderRegistry: Provider, ProviderRegistryRegenerationRun: GenerationRun }, mainAIService }), savedProviders, getRun: () => storedRun, tx };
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
