import test from "node:test";
import assert from "node:assert/strict";
import { processChatOutlookPst } from "../../../../../src/modules/ai/application/processChatOutlookPst.js";

function pstDataUrl(bytes = Buffer.from("pst-content"), fileName = "mailbox.pst") {
  return {
    fileName,
    dataUrl: "data:application/vnd.ms-outlook-pst;base64," + bytes.toString("base64"),
  };
}

test("extracts PST text and preserves the result and per-message lifecycle contract", async () => {
  const events = [];
  const extracted = {
    text: "===== EMAIL 1 =====\nSubject: Hello",
    messages: [{ folderPath: "Inbox/Work", subject: "Hello", text: "Subject: Hello", attachmentCount: 1 }],
    attachments: [{ fileName: "report.pdf", bytes: Buffer.from("pdf") }],
    messageCount: 1,
    scannedMessages: 1,
    skippedItems: 0,
    extractedAttachmentBytes: 3,
    extractedTextCharacters: 31,
    truncated: false,
    folderCount: 2,
  };
  const result = await processChatOutlookPst({
    rawPst: pstDataUrl(),
    totalExtractedChars: 10,
    extractMailbox: (bytes) => {
      assert.equal(bytes.toString(), "pst-content");
      return extracted;
    },
    recordEvent: async (...event) => events.push(event),
  });

  assert.deepEqual(result, {
    pst: {
      fileName: "mailbox.pst",
      mimeType: "application/vnd.ms-outlook-pst",
      text: extracted.text,
      sizeBytes: 11,
      metrics: extracted,
      inputType: "pst",
    },
    totalExtractedChars: 10 + extracted.text.length,
  });
  assert.deepEqual(events.map(([name]) => name), [
    "ai.chat.pst.received",
    "ai.chat.pst.validated",
    "ai.chat.pst.extraction_started",
    "ai.chat.pst.extracted",
    "ai.chat.pst.message.extracted",
  ]);
  assert.equal(events[4][2].folderDepth, 2);
  assert.equal(events[4][2].subjectPresent, true);
});

test("returns null when no PST attachment was supplied", async () => {
  assert.deepEqual(await processChatOutlookPst({}), { pst: null, totalExtractedChars: 0 });
  assert.deepEqual(await processChatOutlookPst({ rawPst: null, totalExtractedChars: 42 }), { pst: null, totalExtractedChars: 42 });
});

test("rejects malformed PST data URLs with the existing validation error", async () => {
  const events = [];
  await assert.rejects(
    processChatOutlookPst({
      rawPst: { fileName: "mailbox.pst", dataUrl: "data:text/plain;base64,QQ==" },
      recordEvent: async (...event) => events.push(event),
    }),
    { code: "CHAT_PST_TYPE_INVALID", statusCode: 400 },
  );
  assert.equal(events[0][0], "ai.chat.pst.validation_failed");
});

test("rejects PST files larger than 20 MB", async () => {
  const bytes = Buffer.alloc(20 * 1024 * 1024 + 1, 1);
  await assert.rejects(
    processChatOutlookPst({ rawPst: pstDataUrl(bytes), extractMailbox: () => assert.fail("must not extract") }),
    { code: "CHAT_PST_TOO_LARGE", statusCode: 413 },
  );
});

test("adds the bounded extraction note when the mailbox parser reports truncation", async () => {
  const result = await processChatOutlookPst({
    rawPst: pstDataUrl(),
    extractMailbox: () => ({
      text: "Partial mailbox",
      messages: [],
      attachments: [],
      messageCount: 1,
      scannedMessages: 500,
      skippedItems: 0,
      extractedAttachmentBytes: 0,
      extractedTextCharacters: 15,
      truncated: true,
    }),
  });
  assert.match(result.pst.text, /up to 50 readable emails, 200 folders and 500 scanned mailbox items/);
});

test("rejects when combined extracted text exceeds 100,000 characters", async () => {
  await assert.rejects(
    processChatOutlookPst({
      rawPst: pstDataUrl(),
      totalExtractedChars: 99_990,
      extractMailbox: () => ({
        text: "x".repeat(11), messages: [], attachments: [], messageCount: 0,
        scannedMessages: 0, skippedItems: 0, extractedAttachmentBytes: 0,
        extractedTextCharacters: 11, truncated: false,
      }),
    }),
    { code: "CHAT_PST_TEXT_TOO_LARGE", statusCode: 413 },
  );
});

test("preserves parser errors and records extraction failure", async () => {
  const events = [];
  await assert.rejects(
    processChatOutlookPst({
      rawPst: pstDataUrl(),
      extractMailbox: () => { throw Object.assign(new Error("Malformed PST"), { code: "CHAT_PST_PARSE_FAILED" }); },
      recordEvent: async (...event) => events.push(event),
    }),
    { code: "CHAT_PST_PARSE_FAILED", message: "Malformed PST", statusCode: 400 },
  );
  assert.equal(events.at(-1)[0], "ai.chat.pst.extraction_failed");
  assert.equal(events.at(-1)[2].code, "CHAT_PST_PARSE_FAILED");
});

test("does not fail successful extraction when audit recording is unavailable", async () => {
  const result = await processChatOutlookPst({
    rawPst: pstDataUrl(),
    extractMailbox: () => ({
      text: "Readable mailbox", messages: [], attachments: [], messageCount: 0,
      scannedMessages: 0, skippedItems: 0, extractedAttachmentBytes: 0,
      extractedTextCharacters: 16, truncated: false,
    }),
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.equal(result.pst.text, "Readable mailbox");
});
