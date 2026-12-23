import test from "node:test";
import assert from "node:assert/strict";
import { processChatImages } from "../../../../../src/modules/ai/application/processChatImages.js";

const png = (fileName = "sample.png") => ({
  fileName,
  mimeType: "image/png",
  dataUrl: `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]).toString("base64")}`,
});

test("returns empty image result when no image input is supplied", async () => {
  const result = await processChatImages();
  assert.deepEqual(result, { images: [], totalImageBytes: 0, emailAttachmentImageBytes: 0 });
});

test("validates and normalizes uploaded images", async () => {
  const result = await processChatImages({ rawImages: [png()], hasImageInput: true });
  assert.equal(result.images.length, 1);
  assert.equal(result.images[0].fileName, "sample.png");
  assert.equal(result.images[0].mimeType, "image/png");
  assert.equal(result.totalImageBytes, 9);
});

test("rejects invalid image count with the existing API error details", async () => {
  let auditCode;
  await assert.rejects(
    processChatImages({ rawImages: [], hasImageInput: true, recordValidationFailure: async (code) => { auditCode = code; } }),
    (error) => error.statusCode === 400 && error.code === "CHAT_IMAGE_COUNT_INVALID" && error.message === "Attach between 1 and 20 images.",
  );
  assert.equal(auditCode, "CHAT_IMAGE_COUNT_INVALID");
});

test("rejects images that exceed the per-image size limit", async () => {
  await assert.rejects(
    processChatImages({ rawImages: [png()], hasImageInput: true, maxImageBytes: 8 }),
    (error) => error.statusCode === 413 && error.code === "CHAT_IMAGE_TOO_LARGE",
  );
});

test("merges email attachment images and records images skipped by limits", async () => {
  const events = [];
  const attachment = { mimeType: "image/jpeg", data: "YWJj", fileName: "mail.jpg", sizeBytes: 3, sourceType: "email" };
  const result = await processChatImages({
    emailAttachmentImages: [attachment],
    recordEmailAttachmentEvent: async (...args) => events.push(args),
  });
  assert.equal(result.images.length, 1);
  assert.equal(result.images[0].source, "email_attachment");
  assert.equal(result.emailAttachmentImageBytes, 3);

  await processChatImages({
    emailAttachmentImages: [attachment],
    maxImages: 0,
    recordEmailAttachmentEvent: async (...args) => events.push(args),
  });
  assert.deepEqual(events[0], ["email", "analysis_skipped", "FAILURE", { fileName: "mail.jpg", code: "EMAIL_ATTACHMENT_IMAGE_LIMIT" }]);
});
