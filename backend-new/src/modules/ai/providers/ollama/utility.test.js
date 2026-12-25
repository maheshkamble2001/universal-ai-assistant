import test from "node:test";
import assert from "node:assert/strict";
import { createOllamaModelRegistry, resolveOllamaCredentials } from "./utility.js";

test("Ollama is configured only when a local endpoint is explicitly set", () => {
  assert.deepEqual(resolveOllamaCredentials({ env: {} }), { configured: false, credentialSource: null });
  assert.deepEqual(resolveOllamaCredentials({ env: { OLLAMA_BASE_URL: "http://127.0.0.1:11434/v1/" } }), {
    configured: true,
    credentialSource: "OLLAMA_BASE_URL",
  });
});

test("Ollama registry exposes local text and vision models", () => {
  const registry = createOllamaModelRegistry({ env: {} });
  const models = registry.list();
  assert.equal(models.length, 2);
  assert.deepEqual(models.find((model) => model.key === "gemma3-4b").modality, ["text", "image"]);
  assert.equal(models.find((model) => model.key === "qwen3-8b").tier, "local");
});

test("Ollama connection test verifies the model is installed", async () => {
  const registry = createOllamaModelRegistry({
    env: {},
    client: { listModels: async () => ({ data: [{ id: "qwen3:8b" }] }) },
  });
  const result = await registry.get("qwen3-8b").testConnection();
  assert.equal(result.success, true);
  assert.equal(result.installed, true);
  assert.equal(result.executionMode, "local");
});

test("Ollama connection test explains when a model has not been pulled", async () => {
  const registry = createOllamaModelRegistry({
    env: {},
    client: { listModels: async () => ({ data: [] }) },
  });
  await assert.rejects(registry.get("gemma3-4b").testConnection(), {
    code: "OLLAMA_MODEL_NOT_INSTALLED",
  });
});

test("Ollama generation uses the local model identifier", async () => {
  const calls = [];
  const registry = createOllamaModelRegistry({
    env: {},
    client: { generate: async (input) => { calls.push(input); return { choices: [{ message: { content: "local response" } }] }; } },
  });
  const response = await registry.get("qwen3-8b").generate({
    messages: [{ role: "user", content: "hello" }],
    maxTokens: 128,
  });
  assert.equal(calls[0].model, "qwen3:8b");
  assert.equal(response.choices[0].message.content, "local response");
});
