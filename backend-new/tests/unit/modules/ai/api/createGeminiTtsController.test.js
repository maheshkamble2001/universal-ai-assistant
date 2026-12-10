import test from "node:test";
import assert from "node:assert/strict";
import { createGeminiTtsController } from "../../../../../src/modules/ai/api/createGeminiTtsController.js";

function responseRecorder() {
  return { statusCode: null, body: null, headers: {}, status(code) { this.statusCode = code; return this; }, set(name, value) { this.headers[name] = value; return this; }, send(body) { this.body = body; return this; }, json(body) { this.body = body; return this; } };
}

test("returns generated audio as JSON for encrypted API transport", async () => {
  const controller = createGeminiTtsController({ ttsService: {
    getStatus: () => ({}),
    generateSpeech: async ({ model }) => ({ provider: "Google Gemini", providerId: "google-gemini", model: model || "gemini-3.8-flash-lite-tts", voiceName: "Kore", mimeType: "audio/wav", audioBuffer: Buffer.from("wav"), audioBase64: Buffer.from("wav").toString("base64") }),
    testConnection: async () => ({ connected: true }),
  }});
  const res = responseRecorder();
  await controller.synthesize({ body: { text: "Hello", model: "gemini-3.8-flash-lite-tts" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.mimeType, "audio/wav");
  assert.equal(res.body.data.model, "gemini-3.8-flash-lite-tts");
  assert.equal(Buffer.from(res.body.data.audioBase64, "base64").toString(), "wav");
});

test("returns structured safe errors", async () => {
  const controller = createGeminiTtsController({ ttsService: {
    getStatus: () => ({}),
    generateSpeech: async () => { throw Object.assign(new Error("API key missing."), { code: "GEMINI_API_KEY_MISSING", statusCode: 503 }); },
    testConnection: async () => ({}),
  }});
  const res = responseRecorder();
  await controller.synthesize({ body: { text: "Hello" }, requestId: "req-tts" }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, "GEMINI_API_KEY_MISSING");
  assert.equal(res.body.requestId, "req-tts");
});
