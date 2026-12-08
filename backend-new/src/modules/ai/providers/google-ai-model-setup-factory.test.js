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

test("unknown/unverified model identifiers are safely metadata-only", async () => {
  const setup = createGoogleAIModelSetup("lyria-realtime", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => { throw new Error("must not create client"); },
  });
  assert.equal(setup.getStatus().ready, false);
  await assert.rejects(setup.testConnection(), { code: "GOOGLE_AI_MODEL_NOT_CALLABLE" });
});

test("generation setup calls the configured model ID", async () => {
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

test("speech setup uses audio response modality and voice configuration", async () => {
  let request;
  const setup = createGoogleAIModelSetup("gemini-3-1-flash-tts", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => ({
      models: {
        generateContent: async (value) => {
          request = value;
          return { candidates: [{ content: { parts: [{ inlineData: { data: "YQ==" } }] } }] };
        },
      },
    }),
  });
  await setup.generateSpeech({ text: "Hello", voiceName: "Kore" });
  assert.equal(request.model, "gemini-3.1-flash-tts-preview");
  assert.deepEqual(request.config.responseModalities, ["AUDIO"]);
  assert.equal(request.config.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Kore");
});

test("embedding setup calls embedContent with the configured model ID", async () => {
  let request;
  const setup = createGoogleAIModelSetup("gemini-embedding-2", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => ({
      models: {
        embedContent: async (value) => {
          request = value;
          return { embeddings: [{ values: [0.1, 0.2] }] };
        },
      },
    }),
  });
  const result = await setup.embedContent({ contents: "hello", taskType: "RETRIEVAL_DOCUMENT" });
  assert.equal(result.embeddings.length, 1);
  assert.equal(request.model, "gemini-embedding-2");
  assert.equal(request.config.taskType, "RETRIEVAL_DOCUMENT");
});

test("capability mismatch prevents text generation on TTS model", async () => {
  const setup = createGoogleAIModelSetup("gemini-3-1-flash-tts", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => { throw new Error("must not create client"); },
  });
  await assert.rejects(setup.generateContent({ contents: "hello" }), {
    code: "GOOGLE_AI_CAPABILITY_MISMATCH",
  });
});

test("missing key is reported without constructing the SDK client", async () => {
  const setup = createGoogleAIModelSetup("gemini-2-5-flash-lite", {
    env: {},
    clientFactory: () => { throw new Error("must not create client"); },
  });
  assert.equal(setup.getStatus().ready, false);
  await assert.rejects(setup.generateContent({ contents: "hello" }), {
    code: "GEMINI_API_KEY_MISSING",
  });
});


test("Live session wrapper forwards realtime input and closes idempotently", async () => {
  const calls = [];
  const setup = createGoogleAIModelSetup("gemini-3-8-live", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => ({
      live: {
        connect: async (options) => {
          assert.equal(options.model, "gemini-3.8-live");
          return {
            sendRealtimeInput: (input) => calls.push(["input", input]),
            sendClientContent: (input) => calls.push(["content", input]),
            sendToolResponse: (input) => calls.push(["tool", input]),
            close: async () => calls.push(["close"]),
          };
        },
      },
    }),
  });
  const session = await setup.connectLive();
  session.sendRealtimeInput({ audio: "frame" });
  session.sendClientContent({ turns: [] });
  await session.close();
  await session.close();
  assert.deepEqual(calls, [["input", { audio: "frame" }], ["content", { turns: [] }], ["close"]]);
  assert.equal(session.closed, true);
  assert.throws(() => session.sendRealtimeInput({}), { code: "GOOGLE_AI_LIVE_SESSION_CLOSED" });
});

test("Lyria music session exposes music controls and closes idempotently", async () => {
  const calls = [];
  const setup = createGoogleAIModelSetup("lyria-realtime", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => ({
      live: {
        music: {
          connect: async (options) => {
            assert.equal(options.model, "lyria-realtime-exp");
            return {
              setWeightedPrompts: (value) => calls.push(["prompts", value]),
              setMusicGenerationConfig: (value) => calls.push(["config", value]),
              play: () => calls.push(["play"]),
              pause: () => calls.push(["pause"]),
              stop: () => calls.push(["stop"]),
              resetContext: () => calls.push(["reset"]),
              close: async () => calls.push(["close"]),
            };
          },
        },
      },
    }),
  });
  const session = await setup.connectMusic();
  session.setWeightedPrompts([{ text: "ambient", weight: 1 }]);
  session.setMusicGenerationConfig({ bpm: 100 });
  session.play();
  session.pause();
  session.stop();
  session.resetContext();
  await session.close();
  await session.close();
  assert.deepEqual(calls.map(([name]) => name), ["prompts", "config", "play", "pause", "stop", "reset", "close"]);
  assert.equal(session.closed, true);
  assert.throws(() => session.play(), { code: "GOOGLE_AI_LIVE_SESSION_CLOSED" });
});

test("Live and music capabilities cannot be used through ordinary generation", async () => {
  const setup = createGoogleAIModelSetup("gemini-3-8-live", {
    env: { GEMINI_API_KEY: "test-secret" },
    clientFactory: () => { throw new Error("must not create client"); },
  });
  await assert.rejects(setup.generateContent({ contents: "hello" }), {
    code: "GOOGLE_AI_CAPABILITY_MISMATCH",
  });
});
