import test from "node:test";
import assert from "node:assert/strict";
import { processChatHtmlDocuments } from "../../../../../src/modules/ai/application/processChatHtmlDocuments.js";

const dataUrl = (mime, text) => "data:" + mime + ";base64," + Buffer.from(text).toString("base64");
const makeAudit = () => {
  const records = [];
  return { records, recordEvent: async (...args) => records.push(args) };
};

test("extracts HTML text and records existing lifecycle events", async () => {
  const audit = makeAudit();
  const result = await processChatHtmlDocuments({
    rawHtmlDocuments: [{ fileName: "page.html", dataUrl: dataUrl("text/html", "<html><head><title>Aether</title></head><body><h1>Hello</h1><p>World</p></body></html>") }],
    documentsProvided: true,
    recordEvent: audit.recordEvent,
  });
  assert.equal(result.htmlDocuments.length, 1);
  assert.equal(result.htmlDocuments[0].fileName, "page.html");
  assert.match(result.htmlDocuments[0].text, /Hello/);
  assert.equal(result.htmlDocuments[0].inputType, "html_document");
  assert.deepEqual(audit.records.map(([action]) => action), [
    "ai.chat.html_document.received",
    "ai.chat.html_document.validated",
    "ai.chat.html_document.extraction_started",
    "ai.chat.html_document.extracted",
  ]);
});

test("rejects an invalid HTML document count with the existing error contract", async () => {
  await assert.rejects(
    processChatHtmlDocuments({ rawHtmlDocuments: [], documentsProvided: true }),
    { code: "CHAT_HTML_DOCUMENT_COUNT_INVALID", statusCode: 400 },
  );
});

test("rejects unsupported and malformed HTML inputs", async () => {
  await assert.rejects(
    processChatHtmlDocuments({ rawHtmlDocuments: [{ fileName: "page.txt", dataUrl: dataUrl("text/plain", "hello") }], documentsProvided: true }),
    { code: "CHAT_HTML_DOCUMENT_TYPE_INVALID" },
  );
  await assert.rejects(
    processChatHtmlDocuments({ rawHtmlDocuments: [{ fileName: "page.html", dataUrl: "data:text/html;base64,QQ" }], documentsProvided: true }),
    { code: "CHAT_HTML_DOCUMENT_INVALID" },
  );
});

test("does not fail successful HTML extraction when audit recording is unavailable", async () => {
  const result = await processChatHtmlDocuments({
    rawHtmlDocuments: [{ fileName: "page.html", dataUrl: dataUrl("text/html", "<p>safe</p>") }],
    documentsProvided: true,
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.match(result.htmlDocuments[0].text, /safe/);
});
