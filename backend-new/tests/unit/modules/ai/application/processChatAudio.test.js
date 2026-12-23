import test from "node:test";
import assert from "node:assert/strict";
import { processChatAudio } from "../../../../../src/modules/ai/application/processChatAudio.js";

const validAudio = (bytes = Buffer.from("audio")) => ({
  fileName: "voice.wav",
  parsed: {
    mimeType: "audio/wav",
    encoded: bytes.toString("base64"),
    bytes,
    isBase64Valid: true,
    signatureValid: true,
  },
});

test("validates audio input and preserves output metadata and lifecycle events", async () => {
  const events = [];
  const audio = await processChatAudio({
    rawAudio: {},
    parseInput: () => validAudio(),
    recordEvent: async (...args) => events.push(args),
  });
  assert.deepEqual(audio, {
    fileName: "voice.wav",
    mimeType: "audio/wav",
    data: Buffer.from("audio").toString("base64"),
    sizeBytes: 5,
  });
  assert.deepEqual(events.map(([action]) => action), [
    "ai.chat.audio.received",
    "ai.chat.audio.validated",
  ]);
});

test("returns null when no audio input is supplied", async () => {
  assert.equal(await processChatAudio({}), null);
});

test("rejects unsupported audio and unavailable transcription", async () => {
  await assert.rejects(
    processChatAudio({ rawAudio: {}, parseInput: () => ({ fileName: "voice.wav", parsed: null }) }),
    (error) => error.code === "CHAT_AUDIO_TYPE_INVALID" && error.statusCode === 400,
  );
  await assert.rejects(
    processChatAudio({ rawAudio: {}, parseInput: () => validAudio(), canTranscribe: false }),
    (error) => error.code === "CHAT_AUDIO_TYPE_INVALID" && error.statusCode === 400,
  );
});

test("rejects invalid Base64, mismatched signatures and empty audio", async () => {
  for (const parsed of [
    { ...validAudio().parsed, isBase64Valid: false },
    { ...validAudio().parsed, signatureValid: false },
    { ...validAudio(Buffer.alloc(0)).parsed },
  ]) {
    await assert.rejects(
      processChatAudio({ rawAudio: {}, parseInput: () => ({ fileName: "voice.wav", parsed }) }),
      (error) => error.code === "CHAT_AUDIO_SIGNATURE_INVALID" && error.statusCode === 400,
    );
  }
});

test("rejects audio larger than 10 MB", async () => {
  await assert.rejects(
    processChatAudio({
      rawAudio: {},
      parseInput: () => validAudio(Buffer.alloc(10 * 1024 * 1024 + 1)),
    }),
    (error) => error.code === "CHAT_AUDIO_TOO_LARGE" && error.statusCode === 413,
  );
});

test("keeps audit failures best-effort", async () => {
  const audio = await processChatAudio({
    rawAudio: {},
    parseInput: () => validAudio(),
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.equal(audio.fileName, "voice.wav");
});
