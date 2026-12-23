import test from "node:test";
import assert from "node:assert/strict";
import { parseImageDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/imageParser.js";

test("parses supported image data URLs and validates signatures", () => {
  const cases = [
    ["image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xdb])],
    ["image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ["image/webp", Buffer.from("RIFF0000WEBP")],
    ["image/gif", Buffer.from("GIF89a")],
  ];
  for (const [mimeType, bytes] of cases) {
    const parsed = parseImageDataUrl("data:" + mimeType + ";base64," + bytes.toString("base64"));
    assert.equal(parsed.mimeType, mimeType);
    assert.equal(parsed.isBase64Valid, true);
    assert.equal(parsed.signatureValid, true);
    assert.deepEqual(parsed.bytes, bytes);
  }
});

test("rejects unsupported and malformed image data URLs", () => {
  assert.equal(parseImageDataUrl(null), null);
  assert.equal(parseImageDataUrl("data:image/svg+xml;base64,PHN2Zz4="), null);
  assert.equal(parseImageDataUrl("data:image/png;base64,not-base64!"), null);
});

test("distinguishes a valid Base64 payload with a mismatched image signature", () => {
  const bytes = Buffer.from("not a PNG");
  const parsed = parseImageDataUrl("data:image/png;base64," + bytes.toString("base64"));
  assert.equal(parsed.isBase64Valid, true);
  assert.equal(parsed.signatureValid, false);
});
