import test from "node:test";
import assert from "node:assert/strict";
import {
  parseMhtmlDataUrl,
  parseEmlDataUrl,
  parseMboxDataUrl,
  parseOutlookMsgDataUrl,
  parseOutlookPstDataUrl,
} from "../../../../../../src/modules/ai/infrastructure/chat-parsers/emailArchiveInputParser.js";

const validDataUrl = (mime, text = "hello") =>
  "data:" + mime + ";base64," + Buffer.from(text).toString("base64");

test("parses MHTML and MHT archives", () => {
  for (const fileName of ["page.mhtml", "page.mht"]) {
    const result = parseMhtmlDataUrl({ fileName, dataUrl: validDataUrl("application/x-mimearchive") });
    assert.equal(result.typeValid, true);
    assert.equal(result.isBase64Valid, true);
    assert.equal(result.fileName, fileName);
    assert.equal(result.bytes.toString(), "hello");
  }
});

test("parses EML and MBOX files with their exact MIME types", () => {
  assert.equal(parseEmlDataUrl({ dataUrl: validDataUrl("message/rfc822") }).typeValid, true);
  assert.equal(parseMboxDataUrl({ fileName: "mail.mbx", dataUrl: validDataUrl("application/mbox") }).typeValid, true);
  assert.equal(parseMboxDataUrl({ fileName: "mail.eml", dataUrl: validDataUrl("application/mbox") }).typeValid, false);
});

test("parses Outlook MSG and PST files with their exact MIME types", () => {
  assert.equal(parseOutlookMsgDataUrl({ dataUrl: validDataUrl("application/vnd.ms-outlook") }).typeValid, true);
  assert.equal(parseOutlookPstDataUrl({ dataUrl: validDataUrl("application/vnd.ms-outlook-pst") }).typeValid, true);
});

test("rejects malformed, empty, non-canonical and mismatched email archive inputs", () => {
  assert.equal(parseMhtmlDataUrl({ fileName: "page.mhtml", dataUrl: "data:text/plain;base64,aGVsbG8=" }).typeValid, false);
  assert.equal(parseEmlDataUrl({ fileName: "message.txt", dataUrl: validDataUrl("message/rfc822") }).typeValid, false);
  assert.equal(parseMboxDataUrl({ dataUrl: "data:application/mbox;base64," }).isBase64Valid, false);
  assert.equal(parseOutlookMsgDataUrl({ dataUrl: "data:application/vnd.ms-outlook;base64,QQ" }).isBase64Valid, false);
  assert.equal(parseOutlookPstDataUrl({ dataUrl: null }).typeValid, false);
});

test("sanitizes email archive filenames and applies existing defaults", () => {
  const sanitized = parseEmlDataUrl({ fileName: "my email!.eml", dataUrl: validDataUrl("message/rfc822") });
  assert.equal(sanitized.fileName, "my_email_.eml");
  assert.equal(parseMhtmlDataUrl({ dataUrl: validDataUrl("application/x-mimearchive") }).fileName, "web-archive.mhtml");
  assert.equal(parseOutlookPstDataUrl({ dataUrl: validDataUrl("application/vnd.ms-outlook-pst") }).fileName, "outlook-mailbox.pst");
});
