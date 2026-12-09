import test from "node:test";
import assert from "node:assert/strict";
import { createAIProviderRegistryController } from "./createAIProviderRegistryController.js";

function response() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function createRegistry() {
  return {
    listProviders: () => [{ id: "google-gemini", configured: true }],
    listModels: (filters) => [{ key: "gemini-flash", filters }],
    getModel: (providerId, modelKey) => providerId === "google-gemini" && modelKey === "gemini-flash"
      ? { providerId, key: modelKey }
      : null,
  };
}

test("provider controller lists providers and forwards model filters", async () => {
  const controller = createAIProviderRegistryController({ registry: createRegistry() });
  const providersResponse = response();
  await controller.listProviders({}, providersResponse);
  assert.equal(providersResponse.statusCode, 200);
  assert.equal(providersResponse.body.data[0].id, "google-gemini");

  const modelsResponse = response();
  await controller.listModels({ query: { providerId: "google-gemini", capability: "generation", modality: "text", configuredOnly: "true" } }, modelsResponse);
  assert.equal(modelsResponse.statusCode, 200);
  assert.deepEqual(modelsResponse.body.data[0].filters, {
    providerId: "google-gemini",
    capability: "generation",
    modality: "text",
    configuredOnly: true,
  });
});

test("provider controller returns 404 for an unknown model", () => {
  const controller = createAIProviderRegistryController({ registry: createRegistry() });
  const res = response();
  controller.getModel({ params: { providerId: "missing", modelKey: "missing" } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.code, "AI_MODEL_NOT_FOUND");
});


test("provider controller returns connection test result", async () => {
  const controller = createAIProviderRegistryController({
    registry: {
      listProviders: () => [],
      listModels: () => [],
      getModel: () => null,
      testModel: async () => ({ success: true, providerId: "groq", modelKey: "llama", latencyMs: 18 }),
    },
  });
  const res = response();
  await controller.testModel({ params: { providerId: "groq", modelKey: "llama" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.latencyMs, 18);
});

test("persists managed model test history when a matching database model exists", async () => {
  const logs = [];
  const updates = [];
  const controller = createAIProviderRegistryController({
    registry: {
      listProviders: () => [], listModels: () => [], getModel: () => null,
      testModel: async () => Object.freeze({ success: true, providerId: "anthropic", modelKey: "claude-haiku-5-5", latencyMs: 25, testedAt: "2026-12-09T10:00:00.000Z" }),
    },
    managedModels: {
      AIProvider: { findOne: async () => ({ id: 9 }) },
      AIModel: { findOne: async () => ({ id: 14, update: async (value) => updates.push(value) }) },
      AIModelTestLog: { create: async (value) => logs.push(value) },
    },
  });
  const res = response();
  await controller.testModel({ params: { providerId: "anthropic", modelKey: "claude-haiku-5-5" }, user: { id: 1 } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.historySaved, true);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].model_id, 14);
  assert.equal(logs[0].success, 1);
  assert.equal(updates[0].last_test_status, "passed");
});

test("keeps provider test result when persistent history storage is unavailable", async () => {
  const controller = createAIProviderRegistryController({
    registry: { listProviders: () => [], listModels: () => [], getModel: () => null, testModel: async () => ({ success: true, latencyMs: 4 }) },
    managedModels: {
      AIProvider: { findOne: async () => { throw new Error("database unavailable"); } },
      AIModel: {}, AIModelTestLog: {},
    },
  });
  const res = response();
  await controller.testModel({ params: { providerId: "anthropic", modelKey: "model" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.success, true);
  assert.equal(res.body.data.historySaved, false);
});
