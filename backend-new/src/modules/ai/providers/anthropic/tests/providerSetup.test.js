import test from "node:test";
import assert from "node:assert/strict";
import { createAnthropicModelRegistry, resolveAnthropicCredentials } from "../utility.js";

test("anthropic credentials are detected without exposing the key", () => {
  const credentials = resolveAnthropicCredentials({ env: { ANTHROPIC_API_KEY: "test-secret" } });
  assert.equal(credentials.configured, true);
  assert.equal(credentials.credentialSource, "ANTHROPIC_API_KEY");
  assert.equal(JSON.stringify(credentials).includes("test-secret"), false);
});

test("anthropic catalogue exposes model setup metadata without making a network request", () => {
  const registry = createAnthropicModelRegistry({ env: {} });
  assert.ok(registry.list().length > 0);
  assert.ok(registry.list().every((model) => model.providerId === "anthropic" && model.modelId));
  assert.equal(registry.get("not-a-model"), null);
});

test("Claude Haiku 5.5 is registered with the official API model ID", () => {
  const registry = createAnthropicModelRegistry({ env: {} });
  const model = registry.get("claude-haiku-5-5");
  assert.equal(model.name, "Claude Haiku 5.5");
  assert.equal(model.modelId, "claude-haiku-5-5");
  assert.equal(model.capability, "chat-completion");
  assert.deepEqual(model.modality, ["text", "image"]);
  assert.equal(typeof model.testConnection, "function");
  assert.equal(typeof model.generate, "function");
});

test("Claude Haiku 5.5 setup fails safely when API key is missing", async () => {
  const registry = createAnthropicModelRegistry({ env: {} });
  const model = registry.get("claude-haiku-5-5");
  await assert.rejects(() => model.generate({ messages: [{ role: "user", content: "ping" }] }), {
    code: "ANTHROPIC_API_KEY_MISSING",
  });
});
