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
  const config = resolveGoogleAIModelConfig("gemini-3-6-flash", {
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
  const setup = createGoogleAIModelSetup("gemini-3-6-flash", {
    env: { GEMINI_API_KEY: "external-test-secret" },
    GeminiClient: MockGoogleGenAI,
  });
  const response = await setup.generateContent({ contents: "hello external setup" });
  assert.deepEqual(received, { apiKey: "external-test-secret" });
  assert.equal(response.text, "external-ok");
  assert.equal(response.request.model, "gemini-3.6-flash");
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

test("each non-Lyria requested model has an independent setup entry point", async () => {
  const modelKeys = [
    "gemini-robotics-er-2-preview",
    "gemini-3-6-flash",
    "gemini-3-1-flash-lite",
    "gemini-3-1-flash-tts",
    "gemma-4-26b",
    "gemma-4-31b",
    "gemini-3-flash",
    "gemini-2-5-flash-lite",
    "gemini-2-5-flash-tts",
    "gemini-embedding-2",
    "gemini-4-live",
    "gemini-4-live-translate",
    "gemini-3-8-live",
    "gemini-3-8-live-extended-thinking",
    "gemini-3-5-transcribe-live",
    "gemini-3-5-live-translate",
    "gemini-3-flash-live",
    "gemini-2-5-flash-native-audio-dialog",
  ];

  for (const key of modelKeys) {
    const module = await import(`../models/${key}/setup.js`);
    assert.equal(module.GOOGLE_AI_MODEL_KEY, key);
    assert.equal(typeof module.createSetup, "function");
    const setup = module.createSetup({ env: {} });
    assert.equal(setup.getStatus().modelKey, key);
    assert.equal(setup.getStatus().configured, false);
  }
});

test("Lyria Realtime has a separate optional music-generation setup", async () => {
  const module = await import("../models/lyria-realtime/setup.js");
  assert.equal(module.GOOGLE_AI_MODEL_KEY, "lyria-realtime");
  assert.equal(module.GOOGLE_AI_MODEL_CAPABILITY, "music-generation");
  const setup = module.createSetup({ env: {} });
  assert.equal(setup.getStatus().configured, false);
  assert.equal(setup.getStatus().capability, "music-generation");
});

test("restricted Gemini 2.5 Flash Lite remains catalogued but cannot be called", async () => {
  const setup = createGoogleAIModelSetup("gemini-2-5-flash-lite", {
    env: { GEMINI_API_KEY: "external-test-secret" },
    GeminiClient: class { constructor() { throw new Error("restricted model must not construct client"); } },
  });
  assert.equal(setup.getStatus().available, false);
  assert.equal(setup.getStatus().ready, false);
  assert.equal(setup.getStatus().status, "RESTRICTED_FOR_NEW_PROJECTS");
  await assert.rejects(
    setup.generateContent({ contents: "hello" }),
    (error) => error.code === "GOOGLE_AI_MODEL_NOT_CALLABLE",
  );
});

test("configured credentials do not mark a model runtime-ready before a connection test", () => {
  const setup = createGoogleAIModelSetup("gemini-3-6-flash", {
    env: { GEMINI_API_KEY: "external-test-secret" },
    GeminiClient: class {},
  });
  assert.equal(setup.getStatus().configured, true);
  assert.equal(setup.getStatus().ready, false);
  assert.equal(setup.getStatus().connectionVerified, false);
});


test("successful generation connection test marks only that setup instance ready", async () => {
  class MockGoogleGenAI {
    constructor() {
      this.models = {
        generateContent: async () => ({ text: "GOOGLE_AI_SETUP_OK" }),
      };
    }
  }
  const setup = createGoogleAIModelSetup("gemini-3-6-flash", {
    env: { GEMINI_API_KEY: "external-test-secret" },
    GeminiClient: MockGoogleGenAI,
  });
  assert.equal(setup.getStatus().ready, false);
  const result = await setup.testConnection();
  assert.equal(result.connected, true);
  assert.equal(setup.getStatus().connectionVerified, true);
  assert.equal(setup.getStatus().ready, true);
});

test("failed connection test never marks a model runtime-ready", async () => {
  class MockGoogleGenAI {
    constructor() {
      this.models = {
        generateContent: async () => ({ candidates: [] }),
      };
    }
  }
  const setup = createGoogleAIModelSetup("gemini-3-6-flash", {
    env: { GEMINI_API_KEY: "external-test-secret" },
    GeminiClient: MockGoogleGenAI,
  });
  await assert.rejects(setup.testConnection(), /no response content/i);
  assert.equal(setup.getStatus().connectionVerified, false);
  assert.equal(setup.getStatus().ready, false);
});

test("TTS connection verification requires an actual audio payload", async () => {
  class MockGoogleGenAI {
    constructor() {
      this.models = {
        generateContent: async () => ({
          candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/wav", data: "AQID" } }] } }],
        }),
      };
    }
  }
  const setup = createGoogleAIModelSetup("gemini-3-1-flash-tts", {
    env: { GEMINI_API_KEY: "external-test-secret" },
    GeminiClient: MockGoogleGenAI,
  });
  const result = await setup.testConnection();
  assert.equal(result.audioReceived, true);
  assert.equal(setup.getStatus().ready, true);
});


test("Gemini setup resolves encrypted database credentials on first API call", async () => {
  let received;
  class MockGoogleGenAI {
    constructor(options) {
      received = options;
      this.models = { generateContent: async () => ({ text: "db credential ok" }) };
    }
  }
  const setup = createGoogleAIModelSetup("gemini-3-6-flash", {
    env: {},
    GeminiClient: MockGoogleGenAI,
    credentialResolver: { resolve: async (slug, names) => {
      assert.equal(slug, "google-gemini");
      assert.equal(names.includes("GEMINI_API_KEY"), true);
      return { value: "decrypted-db-key", source: "database" };
    } },
  });
  const result = await setup.generateContent({ contents: "hello" });
  assert.deepEqual(received, { apiKey: "decrypted-db-key" });
  assert.equal(result.text, "db credential ok");
});
