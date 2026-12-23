import test from "node:test";
import assert from "node:assert/strict";
import { processChatMbox } from "../../../../../src/modules/ai/application/processChatMbox.js";

const mailboxSource = [
  "From sender@example.com Mon Jan  1 00:00:00 2024",
  "From: sender@example.com",
  "To: recipient@example.com",
  "Subject: Aether mailbox test",
  "Content-Type: text/plain; charset=utf-8",
  "",
  "This is a readable mailbox message.",
].join("\r\n");
const dataUrl = (value) => "data:application/mbox;base64," + Buffer.from(value).toString("base64");
const makeAudit = () => {
  const records = [];
  return { records, recordEvent: async (...args) => records.push(args) };
};

test("extracts MBOX text and preserves the existing result and lifecycle contract", async () => {
  const audit = makeAudit();
  const result = await processChatMbox({
    rawMbox: { fileName: "mailbox.mbox", dataUrl: dataUrl(mailboxSource) },
    totalExtractedChars: 12,
    recordEvent: audit.recordEvent,
  });
  assert.equal(result.mbox.fileName, "mailbox.mbox");
  assert.equal(result.mbox.mimeType, "application/mbox");
  assert.equal(result.mbox.inputType, "mbox");
  assert.match(result.mbox.text, /Aether mailbox test/);
  assert.match(result.mbox.text, /readable mailbox message/);
  assert.equal(result.totalExtractedChars, 12 + result.mbox.text.length);
  assert.deepEqual(audit.records.map(([action]) => action), [
    "ai.chat.mbox.received",
    "ai.chat.mbox.validated",
    "ai.chat.mbox.extraction_started",
    "ai.chat.mbox.extracted",
  ]);
});

test("returns null when no MBOX attachment was supplied", async () => {
  assert.deepEqual(await processChatMbox({}), { mbox: null, totalExtractedChars: 0 });
  assert.deepEqual(await processChatMbox({ rawMbox: null, totalExtractedChars: 42 }), {
    mbox: null, totalExtractedChars: 42,
  });
});

test("rejects malformed MBOX data URLs with the existing validation error", async () => {
  const audit = makeAudit();
  await assert.rejects(
    processChatMbox({
      rawMbox: { fileName: "bad.mbox", dataUrl: "data:application/mbox;base64,QQ" },
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_MBOX_TYPE_INVALID", statusCode: 400 },
  );
  assert.deepEqual(audit.records.map(([action]) => action), ["ai.chat.mbox.validation_failed"]);
});

test("rejects MBOX files larger than 15 MB", async () => {
  const oversized = Buffer.alloc(15 * 1024 * 1024 + 1, 1);
  const audit = makeAudit();
  await assert.rejects(
    processChatMbox({
      rawMbox: { fileName: "large.mbox", dataUrl: "data:application/mbox;base64," + oversized.toString("base64") },
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_MBOX_TOO_LARGE", statusCode: 413 },
  );
  assert.deepEqual(audit.records.map(([action]) => action), ["ai.chat.mbox.validation_failed"]);
});

test("rejects when combined extracted mailbox and document text exceeds 100,000 characters", async () => {
  const audit = makeAudit();
  await assert.rejects(
    processChatMbox({
      rawMbox: { fileName: "mailbox.mbox", dataUrl: dataUrl(mailboxSource) },
      totalExtractedChars: 100_000,
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_MBOX_TEXT_TOO_LARGE", statusCode: 413 },
  );
  assert.equal(audit.records.at(-1)[0], "ai.chat.mbox.extraction_failed");
});

test("preserves archive extraction errors and records extraction failure", async () => {
  const audit = makeAudit();
  await assert.rejects(
    processChatMbox({
      rawMbox: { fileName: "broken.mbox", dataUrl: dataUrl("not an mbox archive") },
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_MBOX_FORMAT_INVALID", statusCode: 400 },
  );
  assert.deepEqual(audit.records.map(([action]) => action), [
    "ai.chat.mbox.received",
    "ai.chat.mbox.validated",
    "ai.chat.mbox.extraction_started",
    "ai.chat.mbox.extraction_failed",
  ]);
});

test("does not fail successful extraction when audit recording is unavailable", async () => {
  const result = await processChatMbox({
    rawMbox: { fileName: "mailbox.mbox", dataUrl: dataUrl(mailboxSource) },
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.match(result.mbox.text, /readable mailbox message/);
});
