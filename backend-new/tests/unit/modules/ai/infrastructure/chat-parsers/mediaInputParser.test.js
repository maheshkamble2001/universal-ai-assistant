import test from "node:test";
import assert from "node:assert/strict";
import { parseAudioInput, parseVideoInput } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/mediaInputParser.js";

test("parses audio input metadata and preserves the existing filename fallback", () => {
  const result = parseAudioInput({
    fileName: "voice note.mp3",
    dataUrl: "data:audio/mpeg;base64,QQ==",
  });
  assert.equal(result.fileName, "voice_note.mp3");
  assert.equal(result.parsed.mimeType, "audio/mpeg");
  assert.equal(result.parsed.encoded, "QQ==");
  assert.equal(result.parsed.isBase64Valid, true);
  assert.equal(parseAudioInput({ dataUrl: "data:audio/mpeg;base64,QQ==" }).fileName, "voice-recording");
});

test("parses video input metadata and preserves the existing filename fallback", () => {
  const result = parseVideoInput({
    fileName: "demo clip.mp4",
    dataUrl: "data:video/mp4;base64,QQ==",
  });
  assert.equal(result.fileName, "demo_clip.mp4");
  assert.equal(result.parsed.mimeType, "video/mp4");
  assert.equal(result.parsed.encoded, "QQ==");
  assert.equal(result.parsed.isBase64Valid, true);
  assert.equal(parseVideoInput({ dataUrl: "data:video/mp4;base64,QQ==" }).fileName, "video");
});

test("sanitizes audio and video filenames to the existing 120-character limit", () => {
  const dataUrl = "data:audio/mpeg;base64,QQ==";
  assert.equal(parseAudioInput({ fileName: "a".repeat(130), dataUrl }).fileName.length, 120);
  assert.equal(parseVideoInput({ fileName: "b".repeat(130), dataUrl: "data:video/mp4;base64,QQ==" }).fileName.length, 120);
});

test("keeps filename metadata when audio or video data URLs are invalid", () => {
  assert.deepEqual(parseAudioInput({ fileName: "bad audio.wav", dataUrl: "invalid" }), {
    fileName: "bad_audio.wav",
    parsed: null,
  });
  assert.deepEqual(parseVideoInput({ fileName: "bad video.mov", dataUrl: "invalid" }), {
    fileName: "bad_video.mov",
    parsed: null,
  });
});
