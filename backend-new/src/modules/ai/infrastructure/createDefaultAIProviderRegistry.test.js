import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultAIProviderRegistry } from "./createDefaultAIProviderRegistry.js";

test("default provider registry includes supported providers and keeps Gemini first", () => {
  const registry = createDefaultAIProviderRegistry({ env: {} });
  const providers = registry.listProviders();
  assert.deepEqual(providers.map((provider) => provider.id), ["google-gemini", "openai", "deepseek", "anthropic", "nvidia-nim", "ollama", "groq"]);
  assert.equal(providers[0].name, "Google Gemini");
});

test("default provider registry exposes Claude Haiku 5.5 through Anthropic", () => {
  const registry = createDefaultAIProviderRegistry({ env: {} });
  const model = registry.getModel("anthropic", "claude-haiku-5-5");
  assert.equal(model.name, "Claude Haiku 5.5");
  assert.equal(model.modelId, "claude-haiku-5-5");
  assert.equal(model.providerId, "anthropic");
});


test("default provider adapters resolve managed credentials for OpenAI, DeepSeek and NVIDIA NIM", async () => {
  const originalFetch = globalThis.fetch;
  const resolved = [];
  const credentialResolver = {
    resolve: async (providerId) => {
      resolved.push(providerId);
      return { value: `${providerId}-managed-test-key`, source: "database" };
    },
  };
  globalThis.fetch = async (url, options) => ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [{ message: { content: "adapter execution succeeded" } }],
      usage: { prompt_tokens: 2, completion_tokens: 3 },
    }),
  });
  try {
    const registry = createDefaultAIProviderRegistry({ env: {}, credentialResolver });
    const cases = [
      ["openai", "gpt-4.1-mini"],
      ["deepseek", "deepseek-chat"],
      ["nvidia-nim", "meta-llama-3.1-8b-instruct"],
    ];
    for (const [providerId, modelKey] of cases) {
      const result = await registry.executeModel(providerId, modelKey, {
        messages: [{ role: "user", content: "hello" }],
      });
      assert.equal(result.reply, "adapter execution succeeded");
      assert.equal(result.providerId, providerId);
    }
    assert.deepEqual(resolved, ["openai", "deepseek", "nvidia-nim"]);
    const statuses = await registry.listProvidersWithCredentialStatus();
    assert.equal(statuses.find((item) => item.id === "openai").configured, true);
    assert.equal(statuses.find((item) => item.id === "openai").credentialSource, "database");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("default provider registry exposes Ollama as a local, quota-free adapter", async () => {
  const registry = createDefaultAIProviderRegistry({
    env: { OLLAMA_BASE_URL: "http://127.0.0.1:11434/v1/" },
    ollamaClient: {
      listModels: async () => ({ data: [{ id: "gemma3:4b" }] }),
      generate: async ({ model }) => ({ model, choices: [{ message: { content: "local vision model response" } }] }),
    },
  });
  const provider = registry.listProviders().find((item) => item.id === "ollama");
  assert.equal(provider.category, "local");
  assert.equal(provider.configured, true);
  const model = registry.getModel("ollama", "gemma3-4b");
  assert.deepEqual(model.modality, ["text", "image"]);
  const testResult = await registry.testModel("ollama", "gemma3-4b");
  assert.equal(testResult.success, true);
  const result = await registry.executeModel("ollama", "gemma3-4b", {
    messages: [{ role: "user", content: "hello" }],
  });
  assert.equal(result.providerId, "ollama");
  assert.equal(result.reply, "local vision model response");
});
