import test from "node:test";
import assert from "node:assert/strict";
import { createGroqAudioTranscriptionUtility } from "../audioTranscriptionUtility.js";

const audio = { data: Buffer.from("audio-bytes").toString("base64"), mimeType: "audio/wav", fileName: "voice.wav", responseLanguage: "mr" };

test("Groq Whisper utility sends audio to Large V3 and returns transcript metadata", async () => {
  let request;
  const utility = createGroqAudioTranscriptionUtility({
    client: { audio: { transcriptions: { create: async (input, options) => {
      request = { input, options };
      return { text: "नमस्कार" };
    } } } },
  });
  const result = await utility.transcribe(audio);
  assert.equal(request.input.model, "whisper-large-v3");
  assert.equal(request.input.file.name, "voice.wav");
  assert.equal(request.input.file.type, "audio/wav");
  assert.equal(request.input.language, "mr");
  assert.equal(request.input.temperature, 0);
  assert.equal(request.options.timeout, 90_000);
  assert.deepEqual(result, { transcript: "नमस्कार", provider: "Groq", model: "whisper-large-v3" });
});

test("Groq Whisper utility supports explicitly configured Turbo without silent fallback", async () => {
  let model;
  const utility = createGroqAudioTranscriptionUtility({
    model: "whisper-large-v3-turbo",
    client: { audio: { transcriptions: { create: async (input) => { model = input.model; return { text: "hello" }; } } } },
  });
  await utility.transcribe(audio);
  assert.equal(model, "whisper-large-v3-turbo");
});

test("Groq Whisper utility resolves the encrypted Groq credential on first use", async () => {
  let apiKey;
  class MockGroqClient {
    constructor(options) {
      apiKey = options.apiKey;
      this.audio = { transcriptions: { create: async () => ({ text: "credential ok" }) } };
    }
  }
  const utility = createGroqAudioTranscriptionUtility({
    env: {},
    GroqClient: MockGroqClient,
    credentialResolver: { resolve: async (providerId, names) => {
      assert.equal(providerId, "groq");
      assert.deepEqual(names, ["GROQ_API_KEY"]);
      return { value: "encrypted-provider-key" };
    } },
  });
  assert.equal((await utility.transcribe(audio)).transcript, "credential ok");
  assert.equal(apiKey, "encrypted-provider-key");
});

test("Groq Whisper utility validates audio and rejects unsupported model configuration", async () => {
  const utility = createGroqAudioTranscriptionUtility({ client: {} });
  await assert.rejects(() => utility.transcribe({ ...audio, mimeType: "video/webm" }), { code: "AI_AUDIO_FORMAT_UNSUPPORTED", statusCode: 415 });
  await assert.rejects(() => utility.transcribe({ ...audio, data: "not base64!" }), { code: "AI_AUDIO_INVALID", statusCode: 400 });
  assert.throws(() => createGroqAudioTranscriptionUtility({ model: "unknown-model" }), /must be whisper-large-v3/);
});

test("Groq Whisper utility normalizes provider quota and access errors", async (t) => {
  for (const [status, code] of [[401, "AI_AUDIO_ACCESS_DENIED"], [429, "AI_AUDIO_RATE_LIMITED"], [503, "AI_AUDIO_PROVIDER_UNAVAILABLE"]]) {
    await t.test(String(status), async () => {
      const utility = createGroqAudioTranscriptionUtility({
        client: { audio: { transcriptions: { create: async () => { throw Object.assign(new Error("provider error"), { status }); } } } },
      });
      await assert.rejects(() => utility.transcribe(audio), { code });
    });
  }
});
