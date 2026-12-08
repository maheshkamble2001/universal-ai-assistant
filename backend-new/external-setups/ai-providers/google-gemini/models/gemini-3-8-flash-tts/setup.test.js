import test from "node:test";
import assert from "node:assert/strict";
import {
  createGemini38FlashTtsSetup,
  GEMINI_3_8_FLASH_TTS_MODEL_ID,
  GEMINI_3_8_FLASH_TTS_DEFAULT_VOICE,
} from "./setup.js";

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() { return payload; },
  };
}

function audioPayload(data = Buffer.from("RIFF-test-wave").toString("base64")) {
  return {
    output_audio: { data, mime_type: "audio/wav" },
    status: "completed",
    usage: { total_output_tokens: 18 },
  };
}

test("exposes model defaults and reads AI Studio API key configuration", () => {
  assert.equal(GEMINI_3_8_FLASH_TTS_MODEL_ID, "gemini-3.8-flash-tts");
  assert.equal(GEMINI_3_8_FLASH_TTS_DEFAULT_VOICE, "Kore");

  const setup = createGemini38FlashTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => jsonResponse(audioPayload()),
  });

  assert.equal(setup.getStatus().configured, true);
  assert.equal(setup.getStatus().credentialSource, "environment");
  assert.equal(setup.getStatus().api, "Gemini Developer API");
  assert.equal(setup.getStatus().model, GEMINI_3_8_FLASH_TTS_MODEL_ID);
});

test("missing API key fails before making a network request", async () => {
  let called = false;
  const setup = createGemini38FlashTtsSetup({
    env: {},
    fetchImpl: async () => { called = true; return jsonResponse(audioPayload()); },
  });

  await assert.rejects(
    setup.generateSpeech({ text: "Hello" }),
    (error) => error.code === "GEMINI_API_KEY_MISSING" && error.statusCode === 503,
  );
  assert.equal(called, false);
});

test("validates text, voice, and style", async () => {
  const setup = createGemini38FlashTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => jsonResponse(audioPayload()),
  });

  await assert.rejects(setup.generateSpeech({ text: " " }), (error) => error.code === "GEMINI_TTS_TEXT_REQUIRED");
  await assert.rejects(setup.generateSpeech({ text: "x".repeat(8_001) }), (error) => error.code === "GEMINI_TTS_TEXT_TOO_LONG");
  await assert.rejects(setup.generateSpeech({ text: "Hello", voiceName: " " }), (error) => error.code === "GEMINI_TTS_INVALID_VOICE");
  await assert.rejects(setup.generateSpeech({ text: "Hello", style: 42 }), (error) => error.code === "GEMINI_TTS_INVALID_STYLE");
});

test("sends official Gemini 3.8 TTS Interactions API request and returns WAV audio", async () => {
  let requestUrl;
  let requestOptions;
  const setup = createGemini38FlashTtsSetup({
    env: { GEMINI_API_KEY: "test-key", GEMINI_3_8_FLASH_TTS_VOICE: "Kore" },
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return jsonResponse(audioPayload());
    },
  });

  const result = await setup.generateSpeech({
    text: "Hello from Universal AI Assistant.",
    style: "calm and friendly",
  });

  assert.equal(requestUrl, "https://generativelanguage.googleapis.com/v1beta/interactions");
  assert.equal(requestOptions.method, "POST");
  assert.equal(requestOptions.headers["x-goog-api-key"], "test-key");
  const body = JSON.parse(requestOptions.body);
  assert.equal(body.model, "gemini-3.8-flash-tts");
  assert.deepEqual(body.input[0].content[0], {
    type: "text",
    text: "Hello from Universal AI Assistant.",
    annotations: [{ type: "speech_metadata", style: "calm and friendly" }],
  });
  assert.deepEqual(body.response_format, { type: "audio" });
  assert.deepEqual(body.generation_config.speech_config, [{ voice: "Kore" }]);
  assert.equal(result.mimeType, "audio/wav");
  assert.equal(result.audioBuffer.toString(), "RIFF-test-wave");
  assert.equal(result.audioBase64, result.audioBuffer.toString("base64"));
  assert.equal(result.usage.total_output_tokens, 18);
});

test("omits style annotation when style is not provided", async () => {
  let requestBody;
  const setup = createGemini38FlashTtsSetup({
    env: { GOOGLE_API_KEY: "test-key" },
    fetchImpl: async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return jsonResponse(audioPayload());
    },
  });

  await setup.generateSpeech({ text: "Hello." });
  assert.equal("annotations" in requestBody.input[0].content[0], false);
});

test("extracts audio from raw Interactions API steps response", async () => {
  const base64 = Buffer.from("RIFF-step-audio").toString("base64");
  const setup = createGemini38FlashTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => jsonResponse({
      status: "completed",
      steps: [{ type: "model_output", content: [{ type: "audio", data: base64, mime_type: "audio/wav" }] }],
    }),
  });

  const result = await setup.generateSpeech({ text: "Hello." });
  assert.equal(result.audioBuffer.toString(), "RIFF-step-audio");
});

test("maps authentication, model access, and quota errors without leaking provider details", async () => {
  for (const [status, expectedCode] of [
    [401, "GEMINI_API_UNAUTHENTICATED"],
    [403, "GEMINI_API_PERMISSION_DENIED"],
    [404, "GEMINI_TTS_MODEL_NOT_FOUND"],
    [429, "GEMINI_TTS_RATE_LIMITED"],
  ]) {
    const setup = createGemini38FlashTtsSetup({
      env: { GEMINI_API_KEY: "test-key" },
      fetchImpl: async () => jsonResponse({ error: { status: "PRIVATE_PROVIDER_DETAIL", message: "secret" } }, status),
    });

    await assert.rejects(
      setup.generateSpeech({ text: "Hello." }),
      (error) => error.statusCode === status &&
        error.code === expectedCode &&
        !error.message.includes("secret") &&
        !error.message.includes("PRIVATE_PROVIDER_DETAIL"),
    );
  }
});

test("rejects successful responses that contain no audio", async () => {
  const setup = createGemini38FlashTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => jsonResponse({ status: "completed", steps: [] }),
  });

  await assert.rejects(
    setup.generateSpeech({ text: "Hello." }),
    (error) => error.code === "GEMINI_TTS_EMPTY_AUDIO",
  );
});

test("testConnection performs an API request and reports audio metadata", async () => {
  let called = false;
  const setup = createGemini38FlashTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => { called = true; return jsonResponse(audioPayload()); },
  });

  const result = await setup.testConnection();
  assert.equal(called, true);
  assert.equal(result.connected, true);
  assert.equal(result.model, GEMINI_3_8_FLASH_TTS_MODEL_ID);
  assert.ok(result.audioBytes > 0);
});
