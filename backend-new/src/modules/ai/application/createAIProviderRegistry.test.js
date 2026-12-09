import test from "node:test";
import assert from "node:assert/strict";
import { createAIProviderRegistry } from "./createAIProviderRegistry.js";

function provider(overrides = {}) {
  return {
    id: "sample-ai",
    name: "Sample AI",
    modelRegistry: {
      list: () => [
        { key: "text-pro", name: "Text Pro", modelId: "text-pro-v1", capability: "generation", modality: ["text"] },
        { key: "audio-pro", name: "Audio Pro", capability: "transcription", modality: ["audio"] },
      ],
    },
    getCredentials: () => ({ configured: true, credentialSource: "SAMPLE_AI_API_KEY" }),
    ...overrides,
  };
}

test("registry exposes safe provider metadata and model catalogue", () => {
  const registry = createAIProviderRegistry({ providers: [provider()] });
  assert.deepEqual(registry.listProviders(), [{
    id: "sample-ai",
    name: "Sample AI",
    category: "cloud",
    websiteUrl: null,
    documentationUrl: null,
    configured: true,
    credentialSource: "SAMPLE_AI_API_KEY",
    status: "CONFIGURED",
  }]);
  const model = registry.getModel("sample-ai", "text-pro");
  assert.equal(model.modelId, "text-pro-v1");
  assert.equal(model.configured, true);
  assert.equal(model.connectionVerified, null);
});

test("registry filters models by capability, modality and configured state", () => {
  const registry = createAIProviderRegistry({
    providers: [provider({ getCredentials: () => ({ configured: false }) })],
  });
  assert.equal(registry.listModels({ capability: "generation", modality: "text" }).length, 1);
  assert.equal(registry.listModels({ capability: "generation", modality: "audio" }).length, 0);
  assert.equal(registry.listModels({ configuredOnly: true }).length, 0);
  assert.equal(registry.findProvidersForCapability("generation").length, 0);
});

test("registry supports multiple providers without provider-specific branching", () => {
  const registry = createAIProviderRegistry({
    providers: [
      provider(),
      provider({
        id: "second-ai",
        name: "Second AI",
        modelRegistry: { list: () => [{ key: "second-model", capability: "generation", modality: ["text"] }] },
      }),
    ],
  });
  assert.equal(registry.listProviders().length, 2);
  assert.equal(registry.listModels({ capability: "generation" }).length, 2);
});

test("registry rejects duplicate providers and malformed model entries", () => {
  assert.throws(() => createAIProviderRegistry({ providers: [provider(), provider()] }), { code: "AI_PROVIDER_DUPLICATE" });
  const registry = createAIProviderRegistry({
    providers: [provider({ modelRegistry: { list: () => [{ key: "missing-capability" }] } })],
  });
  assert.throws(() => registry.listModels(), { code: "AI_PROVIDER_REGISTRY_INVALID" });
});

test("registry does not expose credential values or SDK clients", () => {
  const registry = createAIProviderRegistry({
    providers: [provider({ getCredentials: () => ({ configured: true, credentialSource: "SAMPLE_AI_API_KEY", apiKey: "must-not-leak" }) })],
  });
  const output = JSON.stringify({ providers: registry.listProviders(), models: registry.listModels() });
  assert.equal(output.includes("must-not-leak"), false);
  assert.equal(output.includes("client"), false);
});


test("provider registry tests a model and returns safe timing metadata", async () => {
  const registry = createAIProviderRegistry({
    providers: [{
      id: "test-provider",
      name: "Test Provider",
      modelRegistry: {
        list: () => [{ key: "test-model", name: "Test Model", capability: "chat" }],
        get: () => ({ apiModelId: "test-api-model", testConnection: async () => ({ success: true, requestId: "req-1", apiKey: "must-not-leak" }) }),
      },
    }],
  });
  const result = await registry.testModel("test-provider", "test-model");
  assert.equal(result.success, true);
  assert.equal(result.providerId, "test-provider");
  assert.equal(result.modelId, "test-api-model");
  assert.equal(typeof result.latencyMs, "number");
  assert.equal(result.details.apiKey, undefined);
  assert.equal(await registry.testModel("missing", "missing"), null);
});

test("provider registry returns a normalized test failure without throwing", async () => {
  const registry = createAIProviderRegistry({
    providers: [{
      id: "test-provider",
      name: "Test Provider",
      modelRegistry: {
        list: () => [{ key: "test-model", capability: "chat" }],
        get: () => ({ testConnection: async () => { const error = new Error("API key missing"); error.code = "API_KEY_MISSING"; throw error; } }),
      },
    }],
  });
  const result = await registry.testModel("test-provider", "test-model");
  assert.equal(result.success, false);
  assert.equal(result.code, "API_KEY_MISSING");
  assert.equal(result.message, "API key missing");
});


test("provider registry reports missing credentials when adapter setup cannot initialize", async () => {
  const registry = createAIProviderRegistry({
    providers: [{
      id: "groq",
      name: "Groq",
      modelRegistry: {
        list: () => [{ key: "llama", capability: "chat" }],
        get: () => { const error = new Error("GROQ_API_KEY is not configured."); error.code = "GROQ_API_KEY_MISSING"; throw error; },
      },
    }],
  });
  const result = await registry.testModel("groq", "llama");
  assert.equal(result.success, false);
  assert.equal(result.code, "GROQ_API_KEY_MISSING");
  assert.match(result.message, /not configured/);
});


test("provider registry redacts credential-like values from adapter error messages", async () => {
  const registry = createAIProviderRegistry({
    providers: [{
      id: "test-provider",
      name: "Test Provider",
      modelRegistry: {
        list: () => [{ key: "test-model", capability: "chat" }],
        get: () => ({ testConnection: async () => { throw new Error("Authorization: Bearer secret-value"); } }),
      },
    }],
  });
  const result = await registry.testModel("test-provider", "test-model");
  assert.equal(result.success, false);
  assert.doesNotMatch(result.message, /secret-value/);
  assert.match(result.message, /REDACTED/);
});
