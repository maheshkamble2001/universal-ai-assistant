import test from "node:test";
import assert from "node:assert/strict";
import { processChatEmailAttachments } from "../../../../../src/modules/ai/application/processChatEmailAttachments.js";

const makeAudit = () => {
  const records = [];
  return { records, recordEvent: async (...args) => records.push(args) };
};

test("extracts email documents and images with source metadata and lifecycle events", async () => {
  const audit = makeAudit();
  const result = await processChatEmailAttachments({
    attachments: [
      { sourceType: "email", fileName: "notes.txt", mimeType: "text/plain", bytes: Buffer.from("notes") },
      { sourceType: "pst", fileName: "photo.jpg", bytes: Buffer.from("image") },
    ],
    maxDocuments: 2,
    totalExtractedChars: 10,
    recordEvent: audit.recordEvent,
    extractAttachment: async (attachment) => attachment.fileName.endsWith(".jpg")
      ? { status: "image", fileName: attachment.fileName, mimeType: "image/jpeg", data: "aW1hZ2U=", sizeBytes: 5 }
      : { status: "document", fileName: attachment.fileName, mimeType: "text/plain", text: "document text", sizeBytes: 5, metadata: { source: "test" } },
  });
  assert.equal(result.emailAttachmentDocuments.length, 1);
  assert.equal(result.emailAttachmentDocuments[0].sourceType, "email");
  assert.equal(result.emailAttachmentDocuments[0].inputType, "email_attachment");
  assert.deepEqual(result.emailAttachmentDocuments[0].metadata, { source: "test" });
  assert.equal(result.emailAttachmentImages[0].sourceType, "pst");
  assert.equal(result.emailAttachmentImageBytes, 5);
  assert.equal(result.emailAttachmentTextCharacters, 13);
  assert.deepEqual(result.emailAttachmentRecords.map((item) => item.kind), ["document", "image"]);
  assert.deepEqual(audit.records.map(([source, action]) => [source, action]), [
    ["email", "received"], ["email", "validated"], ["email", "extraction_started"], ["email", "extracted"],
    ["pst", "received"], ["pst", "validated"], ["pst", "extraction_started"], ["pst", "extracted"],
  ]);
});

test("skips document text that exceeds the combined character limit or available document slots", async () => {
  const audit = makeAudit();
  const result = await processChatEmailAttachments({
    attachments: [
      { sourceType: "mbox", fileName: "one.txt", bytes: Buffer.from("x") },
      { sourceType: "email", fileName: "two.txt", bytes: Buffer.from("y") },
    ],
    maxDocuments: 1,
    totalExtractedChars: 99_995,
    recordEvent: audit.recordEvent,
    extractAttachment: async () => ({ status: "document", fileName: "text.txt", mimeType: "text/plain", text: "123456", sizeBytes: 6 }),
  });
  assert.equal(result.emailAttachmentDocuments.length, 0);
  assert.deepEqual(audit.records.filter(([, action]) => action === "extraction_skipped").map(([, , , details]) => details.code), [
    "EMAIL_ATTACHMENT_TEXT_LIMIT", "EMAIL_ATTACHMENT_TEXT_LIMIT",
  ]);
});

test("skips images beyond the aggregate image byte limit", async () => {
  const audit = makeAudit();
  const result = await processChatEmailAttachments({
    attachments: [
      { sourceType: "outlook_msg", fileName: "one.jpg", bytes: Buffer.from("1") },
      { sourceType: "outlook_msg", fileName: "two.jpg", bytes: Buffer.from("2") },
    ],
    recordEvent: audit.recordEvent,
    extractAttachment: async (attachment) => ({
      status: "image", fileName: attachment.fileName, mimeType: "image/jpeg", data: "x", sizeBytes: 10 * 1024 * 1024,
    }),
  });
  assert.equal(result.emailAttachmentImages.length, 1);
  assert.equal(result.emailAttachmentImageBytes, 10 * 1024 * 1024);
  assert.equal(audit.records.at(-1)[1], "extraction_skipped");
  assert.equal(audit.records.at(-1)[3].code, "EMAIL_ATTACHMENT_IMAGE_LIMIT");
});

test("records failed and unsupported attachment extraction without failing the batch", async () => {
  const audit = makeAudit();
  const result = await processChatEmailAttachments({
    attachments: [
      { sourceType: "email", fileName: "broken.pdf", bytes: Buffer.from("x") },
      { sourceType: "mbox", fileName: "unknown.bin", bytes: Buffer.from("x") },
    ],
    recordEvent: audit.recordEvent,
    extractAttachment: async (attachment) => attachment.fileName === "broken.pdf"
      ? { status: "failed", reason: "PDF_PARSE_FAILED" }
      : { status: "skipped", reason: "unsupported_attachment_type" },
  });
  assert.equal(result.emailAttachmentRecords.length, 0);
  assert.deepEqual(audit.records.filter(([, action]) => ["extraction_failed", "extraction_skipped"].includes(action)).map(([, action, , details]) => [action, details.code]), [
    ["extraction_failed", "PDF_PARSE_FAILED"],
    ["extraction_skipped", "unsupported_attachment_type"],
  ]);
});

test("caps processing at ten attachments and isolates audit failures", async () => {
  let extractionCalls = 0;
  const result = await processChatEmailAttachments({
    attachments: Array.from({ length: 12 }, (_, index) => ({ sourceType: "email", fileName: index + ".txt", bytes: Buffer.from("x") })),
    recordEvent: async () => { throw new Error("audit unavailable"); },
    extractAttachment: async () => { extractionCalls += 1; return { status: "skipped", reason: "unsupported" }; },
  });
  assert.equal(extractionCalls, 10);
  assert.equal(result.emailAttachmentRecords.length, 0);
});
