import test from "node:test";
import assert from "node:assert/strict";
import { inspectDocumentSignature } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/documentSignatureParser.js";

test("recognizes supported document signatures and matching text extensions", () => {
  assert.equal(inspectDocumentSignature({ fileName: "report.pdf", mimeType: "application/pdf", bytes: Buffer.from("%PDF-1.7") }).isPdf, true);
  assert.equal(inspectDocumentSignature({ fileName: "report.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes: Buffer.from("PK") }).isDocx, true);
  assert.equal(inspectDocumentSignature({ fileName: "report.odt", mimeType: "application/vnd.oasis.opendocument.text", bytes: Buffer.from("PK") }).isOdt, true);
  assert.equal(inspectDocumentSignature({ fileName: "report.rtf", mimeType: "application/rtf", bytes: Buffer.from("{\\rtf1") }).isRtf, true);
  assert.equal(inspectDocumentSignature({ fileName: "notes.md", mimeType: "text/markdown", bytes: Buffer.from("# Notes") }).isText, true);
});

test("rejects mismatched MIME types, extensions, signatures and binary text", () => {
  assert.equal(inspectDocumentSignature({ fileName: "report.pdf", mimeType: "text/plain", bytes: Buffer.from("%PDF-1.7") }).isPdf, false);
  assert.equal(inspectDocumentSignature({ fileName: "report.txt", mimeType: "application/pdf", bytes: Buffer.from("%PDF-1.7") }).isPdf, true);
  assert.equal(inspectDocumentSignature({ fileName: "notes.exe", mimeType: "text/plain", bytes: Buffer.from("plain") }).isText, false);
  assert.equal(inspectDocumentSignature({ fileName: "notes.txt", mimeType: "text/plain", bytes: Buffer.from([0x61, 0x00, 0x62]) }).isText, false);
  assert.deepEqual(inspectDocumentSignature({ fileName: "notes.txt", mimeType: "text/plain", bytes: "plain" }), {
    isPdf: false, isDocx: false, isOdt: false, isRtf: false, isText: false,
  });
});
