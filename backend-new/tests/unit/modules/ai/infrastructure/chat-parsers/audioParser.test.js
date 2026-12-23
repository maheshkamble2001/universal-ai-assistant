import test from "node:test";
import assert from "node:assert/strict";
import { parseAudioDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/audioParser.js";

test("parses supported audio data URLs and validates signatures", () => {
  const bytes = Buffer.from("RIFF\x04\x00\x00\x00WAVEfmt ", "binary");
  const parsed = parseAudioDataUrl(`data:audio/wav;base64,${bytes.toString("base64")}`);
  assert.equal(parsed.mimeType, "audio/wav");
  assert.equal(parsed.isBase64Valid, true);
  assert.equal(parsed.signatureValid, true);
  assert.deepEqual(parsed.bytes, bytes);
});

test("rejects unsupported audio MIME types and malformed data URLs", () => {
  assert.equal(parseAudioDataUrl("data:audio/unknown;base64,AAAA"), null);
  assert.equal(parseAudioDataUrl("not-a-data-url"), null);
});

test("reports mismatched audio signatures without accepting them", () => {
  const bytes = Buffer.from("not-a-wave");
  const parsed = parseAudioDataUrl(`data:audio/wav;base64,${bytes.toString("base64")}`);
  assert.equal(parsed.isBase64Valid, true);
  assert.equal(parsed.signatureValid, false);
});
