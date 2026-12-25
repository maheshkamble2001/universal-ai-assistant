import test from "node:test";
import assert from "node:assert/strict";
import { transcribeChatAudio } from "../../../../../src/modules/ai/application/transcribeChatAudio.js";

const audio = { fileName: "voice.wav", mimeType: "audio/wav", data: "YXVkaW8=", sizeBytes: 5 };

test("transcribes audio and preserves document shape and lifecycle metadata", async () => {
  const events = [];
  const result = await transcribeChatAudio({
    audio,
    mainAIService: { transcribeAudio: async (input) => {
      assert.deepEqual(input, { data: audio.data, mimeType: audio.mimeType, fileName: audio.fileName, responseLanguage: "mr" });
      return { transcript: "नमस्कार", provider: "anthropic", model: "claude-haiku-5-5" };
    } },
    responseLanguage: "mr",
    recordEvent: async (...args) => events.push(args),
    startedAt: Date.now(),
  });
  assert.equal(result.transcript, "नमस्कार");
  assert.deepEqual(result.document, {
    fileName: "voice.wav", mimeType: "text/plain", text: "नमस्कार", inputType: "audio_transcript",
  });
  assert.deepEqual(events.map(([action, outcome]) => [action, outcome]), [
    ["ai.chat.audio.transcription_started", "STARTED"],
    ["ai.chat.audio.transcription_completed", "SUCCESS"],
  ]);
  assert.equal(events[1][2].provider, "anthropic");
  assert.equal(events[1][2].model, "claude-haiku-5-5");
});

test("returns null without audio", async () => {
  assert.equal(await transcribeChatAudio({}), null);
});

test("records failure and rethrows the original transcription error", async () => {
  const events = [];
  const failure = Object.assign(new Error("transcription unavailable"), { code: "AI_AUDIO_UNAVAILABLE" });
  await assert.rejects(transcribeChatAudio({
    audio,
    mainAIService: { transcribeAudio: async () => { throw failure; } },
    recordEvent: async (...args) => events.push(args),
  }), (error) => error === failure);
  assert.deepEqual(events.map(([action, outcome]) => [action, outcome]), [
    ["ai.chat.audio.transcription_started", "STARTED"],
    ["ai.chat.audio.transcription_failed", "FAILURE"],
  ]);
  assert.equal(events[1][2].code, "AI_AUDIO_UNAVAILABLE");
});

test("keeps lifecycle audit failures best-effort", async () => {
  const result = await transcribeChatAudio({
    audio,
    mainAIService: { transcribeAudio: async () => ({ transcript: "ok" }) },
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.equal(result.document.text, "ok");
});
