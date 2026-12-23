import test from "node:test";
import assert from "node:assert/strict";
import { hasValidImageSignature } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/imageSignatureParser.js";

test("recognizes supported image signatures", () => {
  const cases = [
    ["image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xdb])],
    ["image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ["image/gif", Buffer.from("GIF87a")],
    ["image/gif", Buffer.from("GIF89a")],
    ["image/webp", Buffer.from("RIFF0000WEBP")],
  ];
  for (const [mimeType, bytes] of cases) assert.equal(hasValidImageSignature(mimeType, bytes), true, mimeType);
});

test("rejects mismatched, unsupported and non-buffer image data", () => {
  assert.equal(hasValidImageSignature("image/jpeg", Buffer.from("not-jpeg")), false);
  assert.equal(hasValidImageSignature("image/unknown", Buffer.from("data")), false);
  assert.equal(hasValidImageSignature("image/png", "not a buffer"), false);
});
