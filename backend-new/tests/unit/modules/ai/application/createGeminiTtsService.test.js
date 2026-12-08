import test from "node:test";
import assert from "node:assert/strict";
import { createGeminiTtsService, DEFAULT_GEMINI_TTS_MODEL, GEMINI_TTS_MODELS } from "../../../../../src/modules/ai/application/createGeminiTtsService.js";

function fakeSetup(model, configured = true) {
  return {
    getStatus: () => ({ configured, defaultVoice: "Kore" }),
    generateSpeech: async (input) => ({ model, voiceName: input.voiceName || "Kore", mimeType: "audio/wav", audioBuffer: Buffer.from("audio") }),
    testConnection: async () => ({ connected: true, model, audioBytes: 5 }),
  };
}

test("registers Flash Lite and Flash TTS with Flash Lite as default", () => {
  const setups = Object.fromEntries(GEMINI_TTS_MODELS.map(({ id }) => [id, fakeSetup(id)]));
  const status = createGeminiTtsService({ env: {}, setups }).getStatus();
  assert.equal(DEFAULT_GEMINI_TTS_MODEL, "gemini-3.8-flash-lite-tts");
  assert.equal(status.selectedModel, DEFAULT_GEMINI_TTS_MODEL);
  assert.equal(status.models.length, 2);
  assert.equal(status.models.find((item) => item.id === DEFAULT_GEMINI_TTS_MODEL).selected, true);
});

test("uses requested model and passes speech options to its adapter", async () => {
  let received;
  const lite = fakeSetup("gemini-3.8-flash-lite-tts");
  lite.generateSpeech = async (input) => { received = input; return { model: "gemini-3.8-flash-lite-tts", audioBuffer: Buffer.from("wav"), mimeType: "audio/wav" }; };
  const service = createGeminiTtsService({ env: {}, setups: {
    "gemini-3.8-flash-lite-tts": lite,
    "gemini-3.8-flash-tts": fakeSetup("gemini-3.8-flash-tts"),
  }});
  const result = await service.generateSpeech({ model: "gemini-3.8-flash-lite-tts", text: "नमस्कार", voiceName: "Kore", style: "calm" });
  assert.equal(received.text, "नमस्कार");
  assert.equal(received.voiceName, "Kore");
  assert.equal(received.style, "calm");
  assert.equal(result.model, "gemini-3.8-flash-lite-tts");
});

test("rejects unknown model identifiers", async () => {
  const setups = Object.fromEntries(GEMINI_TTS_MODELS.map(({ id }) => [id, fakeSetup(id)]));
  await assert.rejects(createGeminiTtsService({ env: {}, setups }).generateSpeech({ model: "unknown", text: "Hello" }), (error) => error.code === "GEMINI_TTS_MODEL_UNSUPPORTED" && error.statusCode === 400);
});

test("reads the selected model from environment without exposing keys", () => {
  const setups = Object.fromEntries(GEMINI_TTS_MODELS.map(({ id }) => [id, fakeSetup(id)]));
  const status = createGeminiTtsService({ env: { GEMINI_TTS_MODEL: "gemini-3.8-flash-tts" }, setups }).getStatus();
  assert.equal(status.selectedModel, "gemini-3.8-flash-tts");
  assert.equal(JSON.stringify(status).includes("API_KEY"), false);
});
