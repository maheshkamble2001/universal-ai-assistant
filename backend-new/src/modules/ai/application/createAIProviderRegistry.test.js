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


test("registry executes a chat model and normalizes its response and usage", async () => {
  const registry = createAIProviderRegistry({
    providers: [{
      id: "sample-ai",
      name: "Sample AI",
      modelRegistry: {
        list: () => [{ key: "chat-model", name: "Chat Model", modelId: "chat-v1", capability: "chat-completion", modality: ["text"] }],
        get: () => ({
          generate: async ({ messages, maxTokens }) => {
            assert.equal(messages.at(-1).content, "Hello");
            assert.equal(maxTokens, 128);
            return { choices: [{ message: { content: "Hello from provider" } }], usage: { prompt_tokens: 12, completion_tokens: 4, total_tokens: 16 } };
          },
        }),
      },
    }],
  });
  const result = await registry.executeModel("sample-ai", "chat-model", {
    messages: [{ role: "user", content: "Hello" }],
    maxOutputTokens: 128,
  });
  assert.equal(result.reply, "Hello from provider");
  assert.equal(result.model, "chat-v1");
  assert.deepEqual(result.usage, { inputTokens: 12, outputTokens: 4, totalTokens: 16 });
});


test("registry exposes model token capabilities and continues truncated Anthropic output", async () => {
  const calls = [];
  const registry = createAIProviderRegistry({
    providers: [{
      id: "anthropic",
      name: "Anthropic",
      modelRegistry: {
        list: () => [{
          key: "claude-haiku-5-5",
          name: "Claude Haiku 5.5",
          modelId: "claude-haiku-5-5",
          capability: "chat-completion",
          modality: ["text"],
          maxOutputTokens: 128000,
          contextWindow: 1000000,
          pricing: { currency: "USD", inputPerMillionTokens: 0.1, outputPerMillionTokens: 0.5 },
        }],
        get: () => ({
          countTokens: async () => ({ input_tokens: 100 }),
          generate: async ({ messages, maxTokens }) => {
            calls.push({ messages, maxTokens });
            return calls.length === 1
              ? { stop_reason: "max_tokens", content: [{ type: "text", text: "Part one" }], usage: { input_tokens: 100, output_tokens: 16000 } }
              : { stop_reason: "end_turn", content: [{ type: "text", text: "Part two" }], usage: { input_tokens: 150, output_tokens: 20 } };
          },
        }),
      },
      getCredentials: () => ({ configured: true }),
    }],
  });
  const model = registry.getModel("anthropic", "claude-haiku-5-5");
  assert.equal(model.maxOutputTokens, 128000);
  assert.equal(model.contextWindow, 1000000);
  const result = await registry.executeModel("anthropic", "claude-haiku-5-5", {
    messages: [{ role: "system", content: "System" }, { role: "user", content: "Hello" }],
    maxOutputTokens: 32000,
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].maxTokens, 16000);
  assert.equal(calls[1].maxTokens, 16000);
  assert.equal(result.reply, "Part one\nPart two");
  assert.equal(result.completion.status, "complete");
  assert.equal(result.completion.continuationCount, 1);
  assert.equal(result.estimatedCost.estimatedCost, 0.008035);
  assert.deepEqual(result.usage, { inputTokens: 250, outputTokens: 16020, totalTokens: 16270 });
});

test("registry resolves managed database credentials for safe provider and model status", async () => {
  const registry = createAIProviderRegistry({
    providers: [provider({
      getCredentials: () => ({ configured: false }),
      resolveCredentials: async () => ({ configured: true, source: "database", value: "must-not-leak" }),
    })],
  });
  const [providerStatus] = await registry.listProvidersWithCredentialStatus();
  const [modelStatus] = await registry.listModelsWithCredentialStatus({ configuredOnly: true });
  assert.equal(providerStatus.configured, true);
  assert.equal(providerStatus.credentialSource, "database");
  assert.equal(modelStatus.configured, true);
  assert.equal(JSON.stringify({ providerStatus, modelStatus }).includes("must-not-leak"), false);
});
