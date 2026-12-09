import test from "node:test";
import assert from "node:assert/strict";
import { createAnthropicModelRegistry, resolveAnthropicCredentials } from "../utility.js";

test("anthropic credentials are detected without exposing the key", () => {
  const credentials = resolveAnthropicCredentials({ env: {  ANTHROPIC_API_KEY: "test-secret" } });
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
