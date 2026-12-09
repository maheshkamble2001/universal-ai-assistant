import test from "node:test";
import assert from "node:assert/strict";
import { createDeepseekModelRegistry, resolveDeepseekCredentials } from "../utility.js";

test("deepseek credentials are detected without exposing the key", () => {
  const credentials = resolveDeepseekCredentials({ env: {  DEEPSEEK_API_KEY: "test-secret" } });
  assert.equal(credentials.configured, true);
  assert.equal(credentials.credentialSource, "DEEPSEEK_API_KEY");
  assert.equal(JSON.stringify(credentials).includes("test-secret"), false);
});
test("deepseek catalogue exposes model setup metadata without making a network request", () => {
  const registry = createDeepseekModelRegistry({ env: {} });
  assert.ok(registry.list().length > 0);
  assert.ok(registry.list().every((model) => model.providerId === "deepseek" && model.modelId));
  assert.equal(registry.get("not-a-model"), null);
});
