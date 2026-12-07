import test from "node:test";
import assert from "node:assert/strict";
import {
  createGemini4HydrogenSetup,
  GEMINI_4_HYDROGEN_MODEL_ID,
  GEMINI_4_HYDROGEN_DEFAULT_THINKING_LEVEL,
} from "./setup.js";

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return payload;
    },
  };
}

test("Gemini 4 Hydrogen exposes its model-specific defaults", () => {
  assert.equal(GEMINI_4_HYDROGEN_MODEL_ID, "gemini-4-hydrogen");
  assert.equal(GEMINI_4_HYDROGEN_DEFAULT_THINKING_LEVEL, "HIGH");

  const setup = createGemini4HydrogenSetup({
    env: { GEMINI_API_KEY: "unit-test-key" },
  });

  assert.equal(setup.getStatus().model, "gemini-4-hydrogen");
  assert.equal(setup.getStatus().configured, true);
  assert.equal(setup.getStatus().thinkingLevel, "HIGH");
});

test("Gemini 4 Hydrogen reports missing API key without making a request", async () => {
  let requestCalled = false;
  const setup = createGemini4HydrogenSetup({
    env: {},
    fetchImpl: async () => {
      requestCalled = true;
      return jsonResponse({});
    },
  });

  assert.equal(setup.getStatus().configured, false);
  await assert.rejects(
    setup.generate({ input: "test" }),
    (error) => error.code === "GEMINI_API_KEY_MISSING",
  );
  assert.equal(requestCalled, false);
});

test("Gemini 4 Hydrogen sends model and thinking level and parses response", async () => {
  let requestUrl;
  let requestOptions;
  const setup = createGemini4HydrogenSetup({
    env: { GEMINI_API_KEY: "unit-test-key", GEMINI_4_HYDROGEN_THINKING_LEVEL: "XHIGH" },
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return jsonResponse({
        id: "test-interaction",
        status: "completed",
        steps: [{
          type: "model_output",
          content: [{ type: "text", text: "Hydrogen test passed." }],
        }],
      });
    },
  });

  const result = await setup.generate({ input: "Run a setup test." });
  const body = JSON.parse(requestOptions.body);

  assert.equal(requestUrl, "https://generativelanguage.googleapis.com/v1beta/interactions");
  assert.equal(requestOptions.method, "POST");
  assert.equal(requestOptions.headers["x-goog-api-key"], "unit-test-key");
  assert.equal(body.model, "gemini-4-hydrogen");
  assert.equal(body.generation_config.thinking_level, "xhigh");
  assert.equal(result.text, "Hydrogen test passed.");
  assert.equal(result.interactionId, "test-interaction");
});

test("Gemini 4 Hydrogen rejects unsupported thinking levels", async () => {
  const setup = createGemini4HydrogenSetup({
    env: { GEMINI_API_KEY: "unit-test-key" },
    fetchImpl: async () => {
      throw new Error("Fetch must not be called for invalid input.");
    },
  });

  await assert.rejects(
    setup.generate({ input: "test", thinkingLevel: "MINIMAL" }),
    (error) => error.code === "GEMINI_INVALID_THINKING_LEVEL",
  );
});

test("Gemini 4 Hydrogen returns a clear provider error", async () => {
  const setup = createGemini4HydrogenSetup({
    env: { GEMINI_API_KEY: "unit-test-key" },
    fetchImpl: async () => jsonResponse({
      error: { status: "NOT_FOUND", message: "Model is not enabled for this API project." },
    }, 404),
  });

  await assert.rejects(
    setup.generate({ input: "test" }),
    (error) => error.statusCode === 404 && error.code === "NOT_FOUND",
  );
});

test("Gemini 4 Hydrogen testConnection performs a live-style request", async () => {
  const setup = createGemini4HydrogenSetup({
    env: { GEMINI_API_KEY: "unit-test-key" },
    fetchImpl: async () => jsonResponse({
      status: "completed",
      steps: [{
        type: "model_output",
        content: [{ type: "text", text: "Gemini 4 Hydrogen connection successful." }],
      }],
    }),
  });

  const result = await setup.testConnection();
  assert.equal(result.connected, true);
  assert.equal(result.model, "gemini-4-hydrogen");
});
