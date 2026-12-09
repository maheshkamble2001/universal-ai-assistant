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

test("provider controller lists providers and forwards model filters", () => {
  const controller = createAIProviderRegistryController({ registry: createRegistry() });
  const providersResponse = response();
  controller.listProviders({}, providersResponse);
  assert.equal(providersResponse.statusCode, 200);
  assert.equal(providersResponse.body.data[0].id, "google-gemini");

  const modelsResponse = response();
  controller.listModels({ query: { providerId: "google-gemini", capability: "generation", modality: "text", configuredOnly: "true" } }, modelsResponse);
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
