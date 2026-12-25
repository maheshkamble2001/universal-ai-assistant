import test from "node:test";
import assert from "node:assert/strict";
import { parseVideoDataUrl } from "./videoParser.js";

const mp4 = Buffer.from("0000ftypisom0000video").toString("base64");
const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x00, 0x00]).toString("base64");

test("parses a valid MP4 data URL and verifies its signature", () => {
  const result = parseVideoDataUrl(`data:video/mp4;base64,${mp4}`);
  assert.equal(result.mimeType, "video/mp4");
  assert.equal(result.isBase64Valid, true);
  assert.equal(result.signatureValid, true);
});

test("parses a valid WebM data URL and verifies its signature", () => {
  const result = parseVideoDataUrl(`data:video/webm;base64,${webm}`);
  assert.equal(result.mimeType, "video/webm");
  assert.equal(result.signatureValid, true);
});

test("rejects malformed data URLs and unsupported MIME types", () => {
  assert.equal(parseVideoDataUrl("not-a-data-url"), null);
  assert.equal(parseVideoDataUrl("data:application/octet-stream;base64,AAAA"), null);
});

test("marks a mismatched media signature invalid", () => {
  const result = parseVideoDataUrl(`data:video/mp4;base64,${Buffer.from("not-video").toString("base64")}`);
  assert.equal(result.signatureValid, false);
});
