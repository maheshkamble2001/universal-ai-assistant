import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultAIProviderRegistry } from "./createDefaultAIProviderRegistry.js";

test("default provider registry includes supported providers and keeps Gemini first", () => {
  const registry = createDefaultAIProviderRegistry({ env: {} });
  const providers = registry.listProviders();
  assert.deepEqual(providers.map((provider) => provider.id), ["google-gemini", "openai", "deepseek", "anthropic", "nvidia-nim", "groq"]);
  assert.equal(providers[0].name, "Google Gemini");
});
