import test from "node:test";
import assert from "node:assert/strict";
import { processChatOutlookMsg } from "../../../../../src/modules/ai/application/processChatOutlookMsg.js";

function msgDataUrl(bytes = Buffer.from("msg-content"), fileName = "mail.msg") {
  return {
    fileName,
    dataUrl: \`data:application/vnd.ms-outlook;base64,\${bytes.toString("base64")}\`,
  };
}

test("extracts Outlook MSG text and preserves the existing result and lifecycle contract", async () => {
  const events = [];
  const extracted = {
    text: "Subject: Hello\nBody: World",
    subject: "Hello",
    recipientCount: 2,
    attachmentCount: 1,
    attachmentMetadataBytes: 32,
    attachments: [{ fileName: "report.pdf" }],
    extractedAttachmentBytes: 12,
    extractedCharacters: 26,
  };
  const result = await processChatOutlookMsg({
    rawOutlookMsg: msgDataUrl(),
    totalExtractedChars: 10,
    extractMessage: (bytes) => {
      assert.equal(bytes.toString(), "msg-content");
      return extracted;
    },
    recordEvent: async (...event) => events.push(event),
  });

  assert.deepEqual(result, {
    outlookMsg: {
      fileName: "mail.msg",
      mimeType: "application/vnd.ms-outlook",
      text: extracted.text,
      sizeBytes: 11,
      metrics: extracted,
      inputType: "outlook_msg",
    },
    totalExtractedChars: 36,
  });
  assert.deepEqual(events.map(([name]) => name), [
    "ai.chat.outlook_msg.received",
    "ai.chat.outlook_msg.validated",
    "ai.chat.outlook_msg.extraction_started",
    "ai.chat.outlook_msg.extracted",
  ]);
  assert.equal(events[3][2].subjectPresent, true);
  assert.equal(events[3][2].extractedAttachmentCount, 1);
});

test("returns null when no Outlook MSG attachment was supplied", async () => {
  assert.deepEqual(await processChatOutlookMsg({}), {
    outlookMsg: null,
    totalExtractedChars: 0,
  });
  assert.deepEqual(await processChatOutlookMsg({ rawOutlookMsg: null, totalExtractedChars: 42 }), {
    outlookMsg: null,
    totalExtractedChars: 42,
  });
});

test("rejects malformed Outlook MSG data URLs with the existing validation error", async () => {
  await assert.rejects(
    processChatOutlookMsg({ rawOutlookMsg: { fileName: "mail.msg", dataUrl: "data:text/plain;base64,QQ==" } }),
    { code: "CHAT_MSG_TYPE_INVALID", statusCode: 400 },
  );
});

test("rejects Outlook MSG files larger than 15 MB", async () => {
  const bytes = Buffer.alloc(15 * 1024 * 1024 + 1, 1);
  await assert.rejects(
    processChatOutlookMsg({ rawOutlookMsg: msgDataUrl(bytes), extractMessage: () => assert.fail("must not extract") }),
    { code: "CHAT_MSG_TOO_LARGE", statusCode: 413 },
  );
});

test("rejects when combined extracted email and document text exceeds 100,000 characters", async () => {
  await assert.rejects(
    processChatOutlookMsg({
      rawOutlookMsg: msgDataUrl(),
      totalExtractedChars: 99_990,
      extractMessage: () => ({ text: "x".repeat(11), attachments: [] }),
    }),
    { code: "CHAT_MSG_TEXT_TOO_LARGE", statusCode: 413 },
  );
});

test("preserves extraction errors and records extraction failure", async () => {
  const events = [];
  await assert.rejects(
    processChatOutlookMsg({
      rawOutlookMsg: msgDataUrl(),
      extractMessage: () => { throw Object.assign(new Error("Malformed MSG"), { code: "CHAT_MSG_PARSE_FAILED" }); },
      recordEvent: async (...event) => events.push(event),
    }),
    { code: "CHAT_MSG_PARSE_FAILED", message: "Malformed MSG", statusCode: 400 },
  );
  assert.equal(events.at(-1)[0], "ai.chat.outlook_msg.extraction_failed");
  assert.equal(events.at(-1)[2].code, "CHAT_MSG_PARSE_FAILED");
});

test("does not fail successful extraction when audit recording is unavailable", async () => {
  const result = await processChatOutlookMsg({
    rawOutlookMsg: msgDataUrl(),
    extractMessage: () => ({ text: "Readable email", attachments: [] }),
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.equal(result.outlookMsg.text, "Readable email");
});
