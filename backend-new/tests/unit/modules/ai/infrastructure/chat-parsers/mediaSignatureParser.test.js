import test from "node:test";
import assert from "node:assert/strict";
import { hasValidAudioSignature, hasValidVideoSignature } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/mediaSignatureParser.js";

test("recognizes supported audio container signatures", () => {
  const ebml = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
  const cases = [
    ["audio/webm", ebml],
    ["audio/mp4", Buffer.from("0000ftyp")],
    ["audio/wav", Buffer.from("RIFF0000WAVE")],
    ["audio/ogg", Buffer.from("OggS")],
    ["audio/flac", Buffer.from("fLaC")],
    ["audio/mpeg", Buffer.from("ID3")],
    ["audio/mpeg", Buffer.from([0xff, 0xfb, 0x90])],
    ["audio/aac", Buffer.from([0xff, 0xf1, 0x50])],
  ];
  for (const [mimeType, bytes] of cases) assert.equal(hasValidAudioSignature(mimeType, bytes), true, mimeType);
});

test("rejects mismatched and unsupported audio signatures", () => {
  assert.equal(hasValidAudioSignature("audio/webm", Buffer.from("not-webm")), false);
  assert.equal(hasValidAudioSignature("audio/unknown", Buffer.from("data")), false);
});

test("recognizes supported video container signatures", () => {
  const ebml = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
  const cases = [
    ["video/mp4", Buffer.from("0000ftyp")],
    ["video/quicktime", Buffer.from("0000ftyp")],
    ["video/webm", ebml],
    ["video/x-matroska", ebml],
    ["video/x-msvideo", Buffer.from("RIFF0000AVI ")],
  ];
  for (const [mimeType, bytes] of cases) assert.equal(hasValidVideoSignature(mimeType, bytes), true, mimeType);
});

test("rejects mismatched and unsupported video signatures", () => {
  assert.equal(hasValidVideoSignature("video/mp4", Buffer.from("not-mp4!")), false);
  assert.equal(hasValidVideoSignature("video/unknown", Buffer.from("data")), false);
});
