import test from "node:test";
import assert from "node:assert/strict";
import { processChatDocuments } from "../../../../../../src/modules/ai/application/processChatDocuments.js";

const dataUrl = (mime, text) => "data:" + mime + ";base64," + Buffer.from(text).toString("base64");
const events = () => {
  const records = [];
  return { records, recordEvent: async (...args) => records.push(args) };
};

test("extracts supported text documents and records the existing lifecycle events", async () => {
  const audit = events();
  const result = await processChatDocuments({
    rawDocuments: [{ fileName: "notes.txt", dataUrl: dataUrl("text/plain", "Hello Aether") }],
    documentsProvided: true,
    recordEvent: audit.recordEvent,
  });
  assert.deepEqual(result.documents, [{
    fileName: "notes.txt", mimeType: "text/plain", text: "Hello Aether",
    sizeBytes: 12, pageCount: null,
  }]);
  assert.equal(result.totalDocumentBytes, 12);
  assert.equal(result.totalExtractedChars, 12);
  assert.deepEqual(audit.records.map(([action]) => action), [
    "ai.chat.document.received",
    "ai.chat.document.validated",
    "ai.chat.document.text_extraction_started",
    "ai.chat.document.text_extracted",
  ]);
});

test("rejects an invalid document count with the existing error contract", async () => {
  const audit = events();
  await assert.rejects(
    processChatDocuments({ rawDocuments: [], documentsProvided: true, recordEvent: audit.recordEvent }),
    { code: "CHAT_DOCUMENT_COUNT_INVALID", statusCode: 400, message: "Attach between 1 and 5 documents." },
  );
  assert.equal(audit.records[0][0], "ai.chat.document.validation_failed");
});

test("rejects malformed data and a mismatched file signature", async () => {
  await assert.rejects(
    processChatDocuments({ rawDocuments: [{ fileName: "notes.txt", dataUrl: "data:text/plain;base64,QQ" }], documentsProvided: true }),
    { code: "CHAT_DOCUMENT_INVALID" },
  );
  await assert.rejects(
    processChatDocuments({ rawDocuments: [{ fileName: "notes.txt", dataUrl: dataUrl("text/plain", "\u0000binary") }], documentsProvided: true }),
    { code: "CHAT_DOCUMENT_SIGNATURE_INVALID" },
  );
});

test("rejects extracted content beyond the combined character limit", async () => {
  await assert.rejects(
    processChatDocuments({
      rawDocuments: [{ fileName: "large.txt", dataUrl: dataUrl("text/plain", "x".repeat(100001)) }],
      documentsProvided: true,
    }),
    { code: "CHAT_DOCUMENT_TEXT_TOO_LARGE", statusCode: 413 },
  );
});

test("does not fail successful extraction when audit recording is unavailable", async () => {
  const result = await processChatDocuments({
    rawDocuments: [{ fileName: "notes.txt", dataUrl: dataUrl("text/plain", "safe") }],
    documentsProvided: true,
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.equal(result.documents[0].text, "safe");
});
