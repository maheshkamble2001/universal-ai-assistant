import test from "node:test";
import assert from "node:assert/strict";
import { processChatEmail } from "../../../../../src/modules/ai/application/processChatEmail.js";

const emailSource = [
  "From: sender@example.com",
  "To: recipient@example.com",
  "Subject: Aether email test",
  "Content-Type: text/plain; charset=utf-8",
  "",
  "This is the readable email body.",
].join("\r\n");
const dataUrl = (value) => "data:message/rfc822;base64," + Buffer.from(value).toString("base64");
const makeAudit = () => {
  const records = [];
  return { records, recordEvent: async (...args) => records.push(args) };
};

test("extracts EML text and preserves the existing result and lifecycle contract", async () => {
  const audit = makeAudit();
  const result = await processChatEmail({
    rawEmail: { fileName: "message.eml", dataUrl: dataUrl(emailSource) },
    totalExtractedChars: 12,
    recordEvent: audit.recordEvent,
  });
  assert.equal(result.email.fileName, "message.eml");
  assert.equal(result.email.mimeType, "message/rfc822");
  assert.equal(result.email.inputType, "email");
  assert.match(result.email.text, /Aether email test/);
  assert.match(result.email.text, /readable email body/);
  assert.equal(result.totalExtractedChars, 12 + result.email.text.length);
  assert.deepEqual(audit.records.map(([action]) => action), [
    "ai.chat.email.received",
    "ai.chat.email.validated",
    "ai.chat.email.extraction_started",
    "ai.chat.email.extracted",
  ]);
});

test("returns null when no EML attachment was supplied", async () => {
  assert.deepEqual(await processChatEmail({}), { email: null, totalExtractedChars: 0 });
  assert.deepEqual(await processChatEmail({ rawEmail: null, totalExtractedChars: 42 }), {
    email: null, totalExtractedChars: 42,
  });
});

test("rejects malformed EML data URLs with the existing validation error", async () => {
  const audit = makeAudit();
  await assert.rejects(
    processChatEmail({
      rawEmail: { fileName: "bad.eml", dataUrl: "data:message/rfc822;base64,QQ" },
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_EML_TYPE_INVALID", statusCode: 400 },
  );
  assert.deepEqual(audit.records.map(([action]) => action), ["ai.chat.email.validation_failed"]);
});

test("rejects EML files larger than 15 MB", async () => {
  const oversized = Buffer.alloc(15 * 1024 * 1024 + 1, 1);
  const audit = makeAudit();
  await assert.rejects(
    processChatEmail({
      rawEmail: { fileName: "large.eml", dataUrl: "data:message/rfc822;base64," + oversized.toString("base64") },
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_EML_TOO_LARGE", statusCode: 413 },
  );
  assert.deepEqual(audit.records.map(([action]) => action), ["ai.chat.email.validation_failed"]);
});

test("rejects when combined extracted email and document text exceeds 100,000 characters", async () => {
  const audit = makeAudit();
  await assert.rejects(
    processChatEmail({
      rawEmail: { fileName: "message.eml", dataUrl: dataUrl(emailSource) },
      totalExtractedChars: 100_000,
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_EML_TEXT_TOO_LARGE", statusCode: 413 },
  );
  assert.equal(audit.records.at(-1)[0], "ai.chat.email.extraction_failed");
});

test("preserves extraction errors and records extraction failure", async () => {
  const audit = makeAudit();
  await assert.rejects(
    processChatEmail({
      rawEmail: { fileName: "broken.eml", dataUrl: dataUrl("not an email") },
      recordEvent: audit.recordEvent,
    }),
    { code: "CHAT_EML_INVALID", statusCode: 400 },
  );
  assert.deepEqual(audit.records.map(([action]) => action), [
    "ai.chat.email.received",
    "ai.chat.email.validated",
    "ai.chat.email.extraction_started",
    "ai.chat.email.extraction_failed",
  ]);
});

test("does not fail successful extraction when audit recording is unavailable", async () => {
  const result = await processChatEmail({
    rawEmail: { fileName: "message.eml", dataUrl: dataUrl(emailSource) },
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.match(result.email.text, /readable email body/);
});
