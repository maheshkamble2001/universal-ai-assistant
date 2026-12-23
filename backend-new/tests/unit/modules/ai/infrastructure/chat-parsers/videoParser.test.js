import test from "node:test";
import assert from "node:assert/strict";
import { parseVideoDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/videoParser.js";

test("parses supported video data URLs and validates signatures", () => {
  const bytes = Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  const parsed = parseVideoDataUrl(`data:video/mp4;base64,${bytes.toString("base64")}`);
  assert.equal(parsed.mimeType, "video/mp4");
  assert.equal(parsed.isBase64Valid, true);
  assert.equal(parsed.signatureValid, true);
  assert.deepEqual(parsed.bytes, bytes);
});

test("rejects unsupported video MIME types and malformed data URLs", () => {
  assert.equal(parseVideoDataUrl("data:video/unknown;base64,AAAA"), null);
  assert.equal(parseVideoDataUrl("not-a-data-url"), null);
});

test("reports mismatched video signatures without accepting them", () => {
  const bytes = Buffer.from("not-a-video");
  const parsed = parseVideoDataUrl(`data:video/mp4;base64,${bytes.toString("base64")}`);
  assert.equal(parsed.isBase64Valid, true);
  assert.equal(parsed.signatureValid, false);
});
