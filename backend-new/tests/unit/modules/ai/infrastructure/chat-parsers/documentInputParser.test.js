import test from "node:test";
import assert from "node:assert/strict";
import { parseDocumentDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/documentInputParser.js";

test("parses supported PDF, Office, OpenDocument and text document data URLs", () => {
  const bytes = Buffer.from("document");
  for (const mimeType of [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.oasis.opendocument.text",
    "text/plain",
    "text/markdown",
    "application/rtf",
  ]) {
    const parsed = parseDocumentDataUrl({
      dataUrl: "data:" + mimeType + ";base64," + bytes.toString("base64"),
      fileName: "my document.pdf",
    });
    assert.equal(parsed.typeValid, true);
    assert.equal(parsed.dataValid, true);
    assert.equal(parsed.mimeType, mimeType);
    assert.deepEqual(parsed.bytes, bytes);
    assert.equal(parsed.fileName, "my_document.pdf");
  }
});

test("rejects unsupported MIME types and malformed data URL syntax", () => {
  assert.equal(parseDocumentDataUrl({ dataUrl: "data:image/png;base64,YQ==" }).typeValid, false);
  assert.equal(parseDocumentDataUrl({ dataUrl: "not-a-data-url" }).typeValid, false);
  assert.equal(parseDocumentDataUrl({ dataUrl: null }).typeValid, false);
});

test("rejects empty and non-canonical Base64 payloads", () => {
  assert.equal(parseDocumentDataUrl({ dataUrl: "data:text/plain;base64," }).dataValid, false);
  assert.equal(parseDocumentDataUrl({ dataUrl: "data:text/plain;base64,YR==" }).dataValid, false);
});

test("uses an indexed default filename and sanitizes long names", () => {
  assert.equal(parseDocumentDataUrl({ dataUrl: "invalid" }, 2).fileName, "document-3");
  const parsed = parseDocumentDataUrl({ fileName: "bad name/with spaces.txt", dataUrl: "invalid" });
  assert.equal(parsed.fileName, "bad_name_with_spaces.txt");
  assert.equal(parseDocumentDataUrl({ fileName: "x".repeat(130), dataUrl: "invalid" }).fileName.length, 120);
});
