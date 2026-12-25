import test from "node:test";
import assert from "node:assert/strict";
import { createGroqAudioTranscriptionUtility } from "../audioTranscriptionUtility.js";

const audio = { data: Buffer.from("audio-bytes").toString("base64"), mimeType: "audio/wav", fileName: "voice.wav" };

test("Groq Whisper Large V3 translates uploaded speech to English", async () => {
  let request;
  const utility = createGroqAudioTranscriptionUtility({
    client: { audio: { translations: { create: async (input, options) => {
      request = { input, options };
      return { text: "Hello, how are you?" };
    } } } },
  });
  const result = await utility.translate(audio);
  assert.equal(request.input.model, "whisper-large-v3");
  assert.equal(request.input.file.name, "voice.wav");
  assert.equal(request.input.response_format, "json");
  assert.equal(request.input.temperature, 0);
  assert.equal(request.options.timeout, 90_000);
  assert.deepEqual(result, { transcript: "Hello, how are you?", translatedLanguage: "en", provider: "Groq", model: "whisper-large-v3" });
});

test("Groq Whisper translation rejects Turbo because it does not expose translation capability", async () => {
  const utility = createGroqAudioTranscriptionUtility({ model: "whisper-large-v3-turbo", client: {} });
  await assert.rejects(() => utility.translate(audio), { code: "AI_AUDIO_TRANSLATION_MODEL_UNSUPPORTED", statusCode: 400 });
});

test("Groq Whisper translation normalizes provider quota errors", async () => {
  const utility = createGroqAudioTranscriptionUtility({
    client: { audio: { translations: { create: async () => { throw Object.assign(new Error("quota"), { status: 429 }); } } } },
  });
  await assert.rejects(() => utility.translate(audio), { code: "AI_AUDIO_RATE_LIMITED", statusCode: 503 });
});
