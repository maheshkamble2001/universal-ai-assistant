import test from "node:test";
import assert from "node:assert/strict";
import { createNvidiaNimModelRegistry, resolveNvidiaNimCredentials } from "../utility.js";

test("nvidia-nim credentials are detected without exposing the key", () => {
  const credentials = resolveNvidiaNimCredentials({ env: { NVIDIA_API_KEY: "test-secret" } });
  assert.equal(credentials.configured, true);
  assert.equal(credentials.credentialSource, "NVIDIA_API_KEY");
  assert.equal(JSON.stringify(credentials).includes("test-secret"), false);
});
test("nvidia-nim catalogue exposes model setup metadata without making a network request", () => {
  const registry = createNvidiaNimModelRegistry({ env: {} });
  assert.ok(registry.list().length > 0);
  assert.ok(registry.list().every((model) => model.providerId === "nvidia-nim" && model.modelId));
  assert.equal(registry.get("not-a-model"), null);
});
