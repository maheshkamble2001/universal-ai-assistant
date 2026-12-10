import test from "node:test";
import assert from "node:assert/strict";
import {
  createProviderModelRegistry,
  extractProviderText,
  normalizeProviderError,
  resolveFirstConfiguredEnv,
  withProviderTimeout,
} from "./providerUtilities.js";

test("resolves first non-empty credential without requiring a specific provider", () => {
  assert.deepEqual(resolveFirstConfiguredEnv(["A", "B"], { A: " ", B: "secret" }), { value: "secret", source: "B" });
  assert.deepEqual(resolveFirstConfiguredEnv(["A"], {}), { value: null, source: null });
});

test("normalizes common provider errors and retry classification", () => {
  assert.equal(normalizeProviderError({ status: 429 }, { providerId: "groq" }).retryable, true);
  assert.equal(normalizeProviderError({ status: 401 }, { providerId: "gemini" }).code, "GEMINI_ACCESS_DENIED");
  assert.equal(normalizeProviderError({ status: 400 }, { providerId: "gemini" }).retryable, false);
});

test("extracts text from common provider response shapes", () => {
  assert.equal(extractProviderText({ choices: [{ message: { content: " hello " } }] }), "hello");
  assert.equal(extractProviderText({ text: " world " }), "world");
});

test("provider model registry exposes safe catalogue metadata and capability lookup", () => {
  const registry = createProviderModelRegistry({
    providerId: "test",
    catalog: [{ key: "chat", name: "Chat", apiModelId: "chat-v1", capability: "generation", modality: ["text"] }],
    createSetup: (key) => ({ key }),
  });
  assert.deepEqual(registry.findByCapability("generation"), ["chat"]);
  assert.equal(registry.get("chat").key, "chat");
  assert.equal(registry.has("missing"), false);
  assert.throws(() => registry.create("missing"), { code: "AI_MODEL_UNKNOWN" });
});

test("provider timeout aborts the in-flight operation", async () => {
  await assert.rejects(
    withProviderTimeout(({ signal }) => new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }), { timeoutMs: 5 }),
    { name: "TimeoutError" },
  );
});
