import test from "node:test";
import assert from "node:assert/strict";
import {
  createGemini38FlashTtsSetup,
  GEMINI_3_8_FLASH_TTS_MODEL_ID,
  GEMINI_3_8_FLASH_TTS_DEFAULT_VOICE,
} from "./setup.js";

function audioResponse(data = Buffer.from("RIFF-test-wave").toString("base64")) {
  return {
    candidates: [{
      finishReason: "STOP",
      content: {
        parts: [{ inlineData: { mimeType: "audio/wav", data } }],
      },
    }],
    usageMetadata: { candidatesTokenCount: 18 },
  };
}

function createFakeClient(response = audioResponse(), onRequest = () => {}) {
  return {
    models: {
      async generateContent(request) {
        onRequest(request);
        if (response instanceof Error) throw response;
        return response;
      },
    },
  };
}

test("Gemini 3.8 Flash TTS exposes model defaults and ADC status", () => {
  assert.equal(GEMINI_3_8_FLASH_TTS_MODEL_ID, "gemini-3.8-flash-tts");
  assert.equal(GEMINI_3_8_FLASH_TTS_DEFAULT_VOICE, "Kore");

  const setup = createGemini38FlashTtsSetup({
    env: { GOOGLE_CLOUD_PROJECT: "test-project" },
    clientFactory: () => createFakeClient(),
  });

  assert.equal(setup.getStatus().configured, true);
  assert.equal(setup.getStatus().model, GEMINI_3_8_FLASH_TTS_MODEL_ID);
  assert.equal(setup.getStatus().location, "global");
  assert.equal(setup.getStatus().credentialSource, "google-application-default-credentials");
});

test("missing Google Cloud project fails before client creation", async () => {
  let clientCreated = false;
  const setup = createGemini38FlashTtsSetup({
    env: {},
    clientFactory: () => {
      clientCreated = true;
      return createFakeClient();
    },
  });

  await assert.rejects(
    setup.generateSpeech({ text: "Hello" }),
    (error) => error.code === "GEMINI_TTS_PROJECT_ID_MISSING" && error.statusCode === 503,
  );
  assert.equal(clientCreated, false);
});

test("requires non-empty text and enforces the input limit", async () => {
  const setup = createGemini38FlashTtsSetup({
    env: { GOOGLE_CLOUD_PROJECT: "test-project" },
    clientFactory: () => createFakeClient(),
  });

  await assert.rejects(
    setup.generateSpeech({ text: "  " }),
    (error) => error.code === "GEMINI_TTS_TEXT_REQUIRED",
  );
  await assert.rejects(
    setup.generateSpeech({ text: "x".repeat(8_001) }),
    (error) => error.code === "GEMINI_TTS_TEXT_TOO_LONG",
  );
});

test("uses Gemini Enterprise GenerateContent and normalizes WAV audio", async () => {
  let clientOptions;
  let request;
  const setup = createGemini38FlashTtsSetup({
    env: {
      GOOGLE_CLOUD_PROJECT: "test-project",
      GOOGLE_CLOUD_LOCATION: "global",
    },
    clientFactory: (options) => {
      clientOptions = options;
      return createFakeClient(audioResponse(), (value) => { request = value; });
    },
  });

  const result = await setup.generateSpeech({
    text: "Hello from Universal AI Assistant.",
    voiceName: "Kore",
    style: "calm and friendly",
  });

  assert.deepEqual(clientOptions, {
    enterprise: true,
    project: "test-project",
    location: "global",
    apiVersion: "v1",
    httpOptions: { timeout: 90_000 },
  });
  assert.equal(request.model, "gemini-3.8-flash-tts");
  assert.equal(request.contents[0].parts[0].text, "Hello from Universal AI Assistant.");
  assert.deepEqual(request.contents[0].parts[0].speechMetadata, { style: "calm and friendly" });
  assert.deepEqual(request.config.responseModalities, ["AUDIO"]);
  assert.deepEqual(request.config.speechConfig.voiceConfig, { voice: "Kore" });
  assert.equal(result.model, GEMINI_3_8_FLASH_TTS_MODEL_ID);
  assert.equal(result.mimeType, "audio/wav");
  assert.equal(result.audioBuffer.toString(), "RIFF-test-wave");
  assert.equal(result.audioBase64, result.audioBuffer.toString("base64"));
  assert.equal(result.usage.candidatesTokenCount, 18);
});

test("omits speech metadata when no style is requested", async () => {
  let request;
  const setup = createGemini38FlashTtsSetup({
    env: { GOOGLE_CLOUD_PROJECT: "test-project" },
    clientFactory: () => createFakeClient(audioResponse(), (value) => { request = value; }),
  });

  await setup.generateSpeech({ text: "Hello." });
  assert.equal("speechMetadata" in request.contents[0].parts[0], false);
});

test("maps authentication and quota errors without leaking credential data", async () => {
  const authSetup = createGemini38FlashTtsSetup({
    env: { GOOGLE_CLOUD_PROJECT: "test-project" },
    clientFactory: () => createFakeClient(Object.assign(new Error("private credential text"), { status: 403, code: 403 })),
  });
  await assert.rejects(
    authSetup.generateSpeech({ text: "Hello." }),
    (error) => error.statusCode === 403 &&
      error.message.includes("authentication or permissions") &&
      !error.message.includes("private credential text"),
  );

  const quotaSetup = createGemini38FlashTtsSetup({
    env: { GOOGLE_CLOUD_PROJECT: "test-project" },
    clientFactory: () => createFakeClient(Object.assign(new Error("quota details"), { status: 429, code: 429 })),
  });
  await assert.rejects(
    quotaSetup.generateSpeech({ text: "Hello." }),
    (error) => error.statusCode === 429 && error.message.includes("quota or rate limit"),
  );
});

test("rejects successful responses that contain no audio", async () => {
  const setup = createGemini38FlashTtsSetup({
    env: { GOOGLE_CLOUD_PROJECT: "test-project" },
    clientFactory: () => createFakeClient({
      candidates: [{ content: { parts: [{ text: "not audio" }] } }],
    }),
  });

  await assert.rejects(
    setup.generateSpeech({ text: "Hello." }),
    (error) => error.code === "GEMINI_TTS_EMPTY_AUDIO",
  );
});

test("testConnection calls the SDK generation method and reports audio metadata", async () => {
  let called = false;
  const setup = createGemini38FlashTtsSetup({
    env: { GOOGLE_CLOUD_PROJECT: "test-project" },
    clientFactory: () => createFakeClient(audioResponse(), () => { called = true; }),
  });

  const result = await setup.testConnection();
  assert.equal(called, true);
  assert.equal(result.connected, true);
  assert.equal(result.model, GEMINI_3_8_FLASH_TTS_MODEL_ID);
  assert.ok(result.audioBytes > 0);
});
