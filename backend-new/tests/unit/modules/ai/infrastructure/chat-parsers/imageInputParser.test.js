import test from "node:test";
import assert from "node:assert/strict";
import { parseImageInput } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/imageInputParser.js";

test("parses image inputs and preserves supported image metadata", () => {
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const result = parseImageInput({
    fileName: "project screenshot.png",
    dataUrl: "data:image/png;base64," + bytes.toString("base64"),
  });
  assert.equal(result.fileName, "project_screenshot.png");
  assert.equal(result.mimeType, "image/png");
  assert.equal(result.isBase64Valid, true);
  assert.equal(result.signatureValid, true);
  assert.deepEqual(result.bytes, bytes);
});

test("uses the existing indexed filename fallback and sanitization limit", () => {
  const dataUrl = "data:image/gif;base64," + Buffer.from("GIF89a").toString("base64");
  assert.equal(parseImageInput({ dataUrl }, 2).fileName, "image-3");
  assert.equal(parseImageInput({ fileName: "a".repeat(130) + ".png", dataUrl }).fileName.length, 120);
});

test("returns null for unsupported or malformed image data URLs", () => {
  assert.equal(parseImageInput(null), null);
  assert.equal(parseImageInput({ dataUrl: "data:image/svg+xml;base64,PHN2Zz4=" }), null);
});
