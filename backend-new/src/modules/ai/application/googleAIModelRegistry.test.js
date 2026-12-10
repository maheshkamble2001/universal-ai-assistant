import test from "node:test";
import assert from "node:assert/strict";
import { createGoogleAIModelRegistry } from "./googleAIModelRegistry.js";

test("registry exposes all requested model entries without leaking credentials", () => {
  const registry = createGoogleAIModelRegistry({ env: { GEMINI_API_KEY: "secret-value" } });
  const models = registry.list();
  assert.equal(models.length, 19);
  assert.equal(models.some((item) => JSON.stringify(item).includes("secret-value")), false);
  assert.ok(models.some((item) => item.key === "gemini-3-1-flash-tts"));
});

test("registry returns null for unknown model keys", () => {
  const registry = createGoogleAIModelRegistry({ env: {} });
  assert.equal(registry.get("does-not-exist"), null);
});

test("registry status distinguishes configured from callable", () => {
  const registry = createGoogleAIModelRegistry({ env: { GEMINI_API_KEY: "secret-value" } });
  const item = registry.list().find((entry) => entry.key === "lyria-realtime");
  assert.equal(item.configured, true);
  assert.equal(item.ready, false);
  assert.equal(item.status, "ID_VERIFIED_ENDPOINT_ADAPTER_REQUIRED");
});
