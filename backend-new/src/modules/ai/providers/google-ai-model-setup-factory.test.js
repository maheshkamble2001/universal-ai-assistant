import test from "node:test";
import assert from "node:assert/strict";
import { createGoogleAIModelSetup } from "./google-ai-model-setup-factory.js";

test("model setup resolves credentials without exposing API keys in status", () => {
  const setup = createGoogleAIModelSetup("gemini-2-5-flash-lite", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => ({ models: { generateContent: async () => ({ text: "ok" }) } }),
  });
  const status = setup.getStatus();
  assert.equal(status.configured, true);
  assert.equal(JSON.stringify(status).includes("test-secret"), false);
});

test("unverified model identifiers are safely metadata-only", async () => {
  const setup = createGoogleAIModelSetup("gemini-3-6-flash", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => { throw new Error("must not create client"); },
  });
  assert.equal(setup.getStatus().ready, false);
  await assert.rejects(setup.generateContent({ contents: "hello" }), {
    code: "GOOGLE_AI_MODEL_NOT_CALLABLE",
  });
});

test("verified generation setup calls the configured model ID", async () => {
  let request;
  const setup = createGoogleAIModelSetup("gemini-2-5-flash-lite", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => ({
      models: {
        generateContent: async (value) => {
          request = value;
          return { text: "ok" };
        },
      },
    }),
  });
  const response = await setup.generateContent({ contents: "hello" });
  assert.equal(response.text, "ok");
  assert.equal(request.model, "gemini-2.5-flash-lite");
});
