import test from "node:test";
import assert from "node:assert/strict";
import {
  createGemini38FlashLiteTtsSetup,
  GEMINI_3_8_FLASH_LITE_TTS_MODEL_ID,
  GEMINI_3_8_FLASH_LITE_TTS_DEFAULT_VOICE,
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

function audioPayload(data = Buffer.from("RIFF-test-wave").toString("base64")) {
  return {
    candidates: [
      {
        finishReason: "STOP",
        content: { parts: [{ inlineData: { mimeType: "audio/wav", data } }] },
      },
    ],
    usageMetadata: { candidatesTokenCount: 12 },
  };
}

test("Gemini 3.8 Flash-Lite TTS exposes model defaults and status", () => {
  assert.equal(GEMINI_3_8_FLASH_LITE_TTS_MODEL_ID, "gemini-3.8-flash-lite-tts");
  assert.equal(GEMINI_3_8_FLASH_LITE_TTS_DEFAULT_VOICE, "Kore");

  const setup = createGemini38FlashLiteTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
  });
  assert.equal(setup.getStatus().configured, true);
  assert.equal(setup.getStatus().model, GEMINI_3_8_FLASH_LITE_TTS_MODEL_ID);
  assert.equal(setup.getStatus().defaultVoice, "Kore");
});

test("missing API key fails before making a request", async () => {
  let called = false;
  const setup = createGemini38FlashLiteTtsSetup({
    env: {},
    fetchImpl: async () => {
      called = true;
      return jsonResponse({});
    },
  });
  await assert.rejects(
    setup.generateSpeech({ text: "Hello" }),
    (error) =>
      error.code === "GEMINI_API_KEY_MISSING" && error.statusCode === 503,
  );
  assert.equal(called, false);
});

test("requires non-empty text and enforces the input limit", async () => {
  const setup = createGemini38FlashLiteTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
  });
  await assert.rejects(
    setup.generateSpeech({ text: "  " }),
    (error) => error.code === "GEMINI_TTS_TEXT_REQUIRED",
  );
  await assert.rejects(
    setup.generateSpeech({ text: "x".repeat(8001) }),
    (error) => error.code === "GEMINI_TTS_TEXT_TOO_LONG",
  );
});

test("sends GenerateContent TTS request and normalizes audio output", async () => {
  let requestUrl;
  let requestOptions;
  const setup = createGemini38FlashLiteTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return jsonResponse(audioPayload());
    },
  });

  const result = await setup.generateSpeech({
    text: "Hello from Universal AI Assistant.",
    voiceName: "Kore",
    style: "calm and friendly",
  });
  const body = JSON.parse(requestOptions.body);

  assert.equal(
    requestUrl,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent",
  );
  assert.equal(requestOptions.method, "POST");
  assert.equal(requestOptions.headers["x-goog-api-key"], "test-key");
  assert.equal(
    body.contents[0].parts[0].text,
    "calm and friendly\n\nHello from Universal AI Assistant.",
  );
  assert.equal("speechMetadata" in body.contents[0].parts[0], false);
  assert.deepEqual(body.generationConfig.responseModalities, ["AUDIO"]);
  assert.deepEqual(
    body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig,
    { voiceName: "Kore" },
  );
  assert.equal(result.model, GEMINI_3_8_FLASH_LITE_TTS_MODEL_ID);
  assert.equal(result.mimeType, "audio/wav");
  assert.equal(result.audioBuffer.toString(), "RIFF-test-wave");
  assert.equal(result.usage.candidatesTokenCount, 12);
});

test("omits speech metadata when no style is requested", async () => {
  let body;
  const setup = createGemini38FlashLiteTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return jsonResponse(audioPayload());
    },
  });
  await setup.generateSpeech({ text: "Hello." });
  assert.equal("speechMetadata" in body.contents[0].parts[0], false);
});

test("maps provider errors without leaking the API key", async () => {
  const setup = createGemini38FlashLiteTtsSetup({
    env: { GEMINI_API_KEY: "secret-test-key" },
    fetchImpl: async () =>
      jsonResponse(
        {
          error: { status: "RESOURCE_EXHAUSTED", message: "Quota exceeded." },
        },
        429,
      ),
  });
  await assert.rejects(
    setup.generateSpeech({ text: "Hello." }),
    (error) =>
      error.statusCode === 429 &&
      error.code === "RESOURCE_EXHAUSTED" &&
      !error.message.includes("secret-test-key"),
  );
});

test("rejects successful responses that contain no audio", async () => {
  const setup = createGemini38FlashLiteTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () =>
      jsonResponse({
        candidates: [{ content: { parts: [{ text: "not audio" }] } }],
      }),
  });
  await assert.rejects(
    setup.generateSpeech({ text: "Hello." }),
    (error) => error.code === "GEMINI_TTS_EMPTY_AUDIO",
  );
});

test("testConnection makes a speech-generation request and reports audio metadata", async () => {
  let called = false;
  const setup = createGemini38FlashLiteTtsSetup({
    env: { GEMINI_API_KEY: "test-key" },
    fetchImpl: async () => {
      called = true;
      return jsonResponse(audioPayload());
    },
  });
  const result = await setup.testConnection();
  assert.equal(called, true);
  assert.equal(result.connected, true);
  assert.equal(result.model, GEMINI_3_8_FLASH_LITE_TTS_MODEL_ID);
  assert.ok(result.audioBytes > 0);
});
