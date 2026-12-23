import test from "node:test";
import assert from "node:assert/strict";
import { processChatMhtml } from "../../../../../src/modules/ai/application/processChatMhtml.js";

const archive = [
  'MIME-Version: 1.0',
  'Content-Type: multipart/related; boundary="aether-boundary"',
  "",
  "--aether-boundary",
  "Content-Type: text/html; charset=utf-8",
  "Content-Transfer-Encoding: 8bit",
  "",
  "<html><head><title>Saved Guide</title></head><body><h1>Welcome</h1><p>MHTML page content.</p></body></html>",
  "--aether-boundary--",
  "",
].join("\r\n");
const dataUrl = (value) => "data:application/x-mimearchive;base64," + Buffer.from(value).toString("base64");
const makeAudit = () => {
  const records = [];
  return { records, recordEvent: async (...args) => records.push(args) };
};

test("extracts MHTML text and preserves the existing result and lifecycle contract", async () => {
  const audit = makeAudit();
  const result = await processChatMhtml({
    rawMhtml: { fileName: "saved-page.mhtml", dataUrl: dataUrl(archive) },
    recordEvent: audit.recordEvent,
  });
  assert.equal(result.mhtml.fileName, "saved-page.mhtml");
  assert.equal(result.mhtml.mimeType, "application/x-mimearchive");
  assert.equal(result.mhtml.inputType, "mhtml");
  assert.match(result.mhtml.text, /Welcome/);
  assert.match(result.mhtml.text, /MHTML page content/);
  assert.equal(result.mhtml.metrics.title, "Saved Guide");
  assert.deepEqual(audit.records.map(([action]) => action), [
    "ai.chat.mhtml.received",
    "ai.chat.mhtml.validated",
    "ai.chat.mhtml.extraction_started",
    "ai.chat.mhtml.extracted",
  ]);
});

test("returns null when no MHTML attachment was supplied", async () => {
  assert.deepEqual(await processChatMhtml({}), { mhtml: null });
  assert.deepEqual(await processChatMhtml({ rawMhtml: null }), { mhtml: null });
});

test("rejects malformed MHTML data URLs with the existing validation error", async () => {
  const audit = makeAudit();
  await assert.rejects(
    processChatMhtml({
      rawMhtml: { fileName: "bad.mhtml", dataUrl: "data:application/x-mimearchive;base64,QQ" },
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_MHTML_TYPE_INVALID", statusCode: 400 },
  );
  assert.deepEqual(audit.records.map(([action]) => action), ["ai.chat.mhtml.validation_failed"]);
});

test("rejects MHTML archives larger than 15 MB", async () => {
  const oversized = Buffer.alloc(15 * 1024 * 1024 + 1, 1);
  const audit = makeAudit();
  await assert.rejects(
    processChatMhtml({
      rawMhtml: { fileName: "large.mhtml", dataUrl: "data:application/x-mimearchive;base64," + oversized.toString("base64") },
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_MHTML_TOO_LARGE", statusCode: 413 },
  );
  assert.deepEqual(audit.records.map(([action]) => action), ["ai.chat.mhtml.validation_failed"]);
});

test("preserves extraction errors and records extraction failure", async () => {
  const audit = makeAudit();
  await assert.rejects(
    processChatMhtml({
      rawMhtml: { fileName: "broken.mhtml", dataUrl: dataUrl("not a multipart archive") },
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_MHTML_INVALID", statusCode: 400 },
  );
  assert.deepEqual(audit.records.map(([action]) => action), [
    "ai.chat.mhtml.received",
    "ai.chat.mhtml.validated",
    "ai.chat.mhtml.extraction_started",
    "ai.chat.mhtml.extraction_failed",
  ]);
});

test("does not fail successful extraction when audit recording is unavailable", async () => {
  const result = await processChatMhtml({
    rawMhtml: { fileName: "saved-page.mht", dataUrl: dataUrl(archive) },
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.match(result.mhtml.text, /MHTML page content/);
});
