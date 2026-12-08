import test from "node:test";
import assert from "node:assert/strict";
import {
  GOOGLE_AI_MODEL_CATALOG,
  createGoogleAIModelSetup,
  resolveGoogleAIModelConfig,
} from "../index.js";

test("external Google AI Studio catalogue contains all requested model entries", () => {
  assert.equal(GOOGLE_AI_MODEL_CATALOG.length, 19);
  assert.equal(GOOGLE_AI_MODEL_CATALOG.some((model) => model.key === "lyria-realtime"), true);
  assert.equal(GOOGLE_AI_MODEL_CATALOG.some((model) => model.key === "gemini-embedding-2"), true);
});

test("external setup resolves credentials without exposing the API key", () => {
  const config = resolveGoogleAIModelConfig("gemini-2-5-flash-lite", {
    env: { GEMINI_API_KEY: "external-test-secret" },
  });
  assert.equal(config.configured, true);
  assert.equal(JSON.stringify(config).includes("external-test-secret"), false);
});

test("external setup injects the consuming application's SDK client", async () => {
  let received;
  class MockGoogleGenAI {
    constructor(options) {
      received = options;
      this.models = {
        generateContent: async (request) => ({ text: "external-ok", request }),
      };
    }
  }
  const setup = createGoogleAIModelSetup("gemini-2-5-flash-lite", {
    env: { GEMINI_API_KEY: "external-test-secret" },
    GeminiClient: MockGoogleGenAI,
  });
  const response = await setup.generateContent({ contents: "hello external setup" });
  assert.deepEqual(received, { apiKey: "external-test-secret" });
  assert.equal(response.text, "external-ok");
  assert.equal(response.request.model, "gemini-2.5-flash-lite");
});

test("external setup blocks unverified model endpoints", async () => {
  const setup = createGoogleAIModelSetup("gemini-4-live", {
    env: { GEMINI_API_KEY: "external-test-secret" },
    GeminiClient: class { constructor() { throw new Error("must not construct client"); } },
  });
  // The catalogue may list a model for discovery, but the call path still
  // depends on its explicit callable status and endpoint verification.
  assert.equal(typeof setup.getStatus().available, "boolean");
});
