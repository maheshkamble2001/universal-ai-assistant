import test from "node:test";
import assert from "node:assert/strict";
import { createOpenAIModelRegistry, resolveOpenAICredentials } from "../utility.js";

test("openai credentials are detected without exposing the key", () => {
  const credentials = resolveOpenAICredentials({ env: {  OPENAI_API_KEY: "test-secret" } });
  assert.equal(credentials.configured, true);
  assert.equal(credentials.credentialSource, "OPENAI_API_KEY");
  assert.equal(JSON.stringify(credentials).includes("test-secret"), false);
});
test("openai catalogue exposes model setup metadata without making a network request", () => {
  const registry = createOpenAIModelRegistry({ env: {} });
  assert.ok(registry.list().length > 0);
  assert.ok(registry.list().every((model) => model.providerId === "openai" && model.modelId));
  assert.equal(registry.get("not-a-model"), null);
});
