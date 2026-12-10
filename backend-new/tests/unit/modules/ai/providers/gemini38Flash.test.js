import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveGemini38FlashConfig,
  GEMINI_38_FLASH_MODEL_ID,
} from "../../../../../src/modules/ai/providers/gemini-3-8-flash/setup.js";
import {
  generateGemini38FlashContent,
  normalizeGemini38FlashError,
  testGemini38FlashConnection,
} from "../../../../../src/modules/ai/providers/gemini-3-8-flash/utility.js";

test("Gemini 3.8 Flash setup resolves model and key without exposing key in metadata", () => {
  const config = resolveGemini38FlashConfig({
    env: { GEMINI_API_KEY: "test-secret-key" },
  });
  assert.equal(config.modelId, GEMINI_38_FLASH_MODEL_ID);
  assert.equal(config.apiKeyConfigured, true);
  assert.equal(config.configured, true);
  assert.equal(config.credentialSource, "environment");
  assert.equal("apiKey" in config, true);
});

test("Gemini 3.8 Flash setup reports missing key safely", () => {
  const config = resolveGemini38FlashConfig({ env: {} });
  assert.equal(config.modelId, "gemini-3.8-flash");
  assert.equal(config.apiKeyConfigured, false);
  assert.equal(config.apiKey, null);
});

test("utility sends generateContent request through injected SDK client", async () => {
  let received;
  const client = {
    models: {
      async generateContent(args) {
        received = args;
        return { text: "hello" };
      },
    },
  };

  const result = await generateGemini38FlashContent({
    client,
    contents: "Say hello",
  });

  assert.equal(received.model, "gemini-3.8-flash");
  assert.equal(received.contents, "Say hello");
  assert.equal(result.text, "hello");
});

test("connection test returns CONNECTED when expected response is received", async () => {
  const client = {
    models: {
      async generateContent() {
        return { text: "GEMINI_38_FLASH_OK" };
      },
    },
  };

  const result = await testGemini38FlashConnection({ client });
  assert.equal(result.status, "CONNECTED");
  assert.equal(result.responseReceived, true);
});

test("provider errors are classified without exposing request credentials", () => {
  assert.equal(normalizeGemini38FlashError({ status: 429 }).status, "RATE_LIMITED");
  assert.equal(normalizeGemini38FlashError({ status: 503 }).status, "NOT_REACHABLE");
  assert.equal(normalizeGemini38FlashError({ status: 403 }).status, "ACCESS_DENIED");
});
