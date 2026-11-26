import test from "node:test";
import assert from "node:assert/strict";
import { testProviderSetupConnection, PROVIDER_SETUP_LIVE_TEST_IDS } from "./providerSetupLiveTest.js";

test("live-test allowlist contains only the hosted providers currently enabled for individual setup testing", () => {
  assert.deepEqual(PROVIDER_SETUP_LIVE_TEST_IDS, ["groq", "nvidia-nim", "cohere"]);
});

test("unsupported and deferred providers cannot use the generic live-test endpoint", async () => {
  const result = await testProviderSetupConnection({ providerId: "openrouter", apiKey: "temporary", model: "test-model" });
  assert.equal(result.success, false);
  assert.equal(result.status, 400);
});

test("missing provider key is reported without making a network request", async () => {
  const previous = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  try {
    const result = await testProviderSetupConnection({ providerId: "groq", model: "llama-test-model" });
    assert.equal(result.success, false);
    assert.equal(result.status, 409);
    assert.equal(result.data.runningStatus, "NOT_CONFIGURED");
    assert.equal(result.message.includes("GROQ_API_KEY"), true);
  } finally {
    if (previous === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = previous;
  }
});

test("model ID is required before any provider request is made", async () => {
  const result = await testProviderSetupConnection({ providerId: "groq", apiKey: "temporary-test-key" });
  assert.equal(result.success, false);
  assert.equal(result.status, 400);
  assert.equal(result.data.runningStatus, "MODEL_REQUIRED");
});
