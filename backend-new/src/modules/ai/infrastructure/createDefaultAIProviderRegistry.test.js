import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultAIProviderRegistry } from "./createDefaultAIProviderRegistry.js";

test("default provider registry includes supported providers and keeps Gemini first", () => {
  const registry = createDefaultAIProviderRegistry({ env: {} });
  const providers = registry.listProviders();
  assert.deepEqual(providers.map((provider) => provider.id), ["google-gemini", "openai", "deepseek", "anthropic", "nvidia-nim", "groq"]);
  assert.equal(providers[0].name, "Google Gemini");
});

test("default provider registry exposes Claude Haiku 5.5 through Anthropic", () => {
  const registry = createDefaultAIProviderRegistry({ env: {} });
  const model = registry.getModel("anthropic", "claude-haiku-5-5");
  assert.equal(model.name, "Claude Haiku 5.5");
  assert.equal(model.modelId, "claude-haiku-5-5");
  assert.equal(model.providerId, "anthropic");
});
