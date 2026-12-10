import test from "node:test";
import assert from "node:assert/strict";
import {
  createGoogleGeminiModelRegistry,
  extractGoogleGeminiText,
  normalizeGoogleGeminiError,
  resolveGoogleGeminiCredentials,
} from "../utility.js";

test("Gemini utilities resolve credentials without returning secrets in status metadata", () => {
  const credentials = resolveGoogleGeminiCredentials({ env: { GEMINI_API_KEY: "test-secret" } });
  assert.equal(credentials.configured, true);
  assert.equal(credentials.credentialSource, "GEMINI_API_KEY");
  assert.equal(JSON.stringify({ configured: credentials.configured, credentialSource: credentials.credentialSource }).includes("test-secret"), false);
});

test("Gemini utility normalizes errors and response text", () => {
  assert.equal(normalizeGoogleGeminiError({ status: 503 }).retryable, true);
  assert.equal(extractGoogleGeminiText({ text: "Gemini reply" }), "Gemini reply");
});

test("Gemini registry lists catalogued models and creates model setup lazily", () => {
  const registry = createGoogleGeminiModelRegistry({ env: {} });
  assert.equal(registry.providerId, "google-gemini");
  assert.equal(registry.list().length > 0, true);
  assert.equal(registry.get("gemini-3-6-flash").getStatus().configured, false);
  assert.deepEqual(registry.findByCapability("generation").includes("gemini-3-6-flash"), true);
});
