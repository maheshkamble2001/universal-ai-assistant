import test from "node:test";
import assert from "node:assert/strict";
import { parsePresentationDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/presentationInputParser.js";

const pptxDataUrl = (bytes = Buffer.from("PK\u0003\u0004presentation")) =>
  "data:application/vnd.openxmlformats-officedocument.presentationml.presentation;base64," + bytes.toString("base64");

test("parses a valid PPTX data URL and sanitizes its filename", () => {
  const parsed = parsePresentationDataUrl({
    dataUrl: pptxDataUrl(),
    fileName: "quarterly report!.pptx",
  });
  assert.equal(parsed.valid, true);
  assert.equal(parsed.fileName, "quarterly_report_.pptx");
  assert.equal(parsed.mimeType, "application/vnd.openxmlformats-officedocument.presentationml.presentation");
  assert.equal(parsed.bytes.toString(), "PK\u0003\u0004presentation");
});

test("rejects missing data, wrong MIME, invalid Base64 and non-ZIP signatures", () => {
  for (const input of [
    null,
    {},
    { dataUrl: "data:application/pdf;base64,UERG" },
    { dataUrl: "data:application/vnd.openxmlformats-officedocument.presentationml.presentation;base64,%%%" },
    { dataUrl: pptxDataUrl(Buffer.from("not a zip")) },
  ]) {
    assert.equal(parsePresentationDataUrl(input).valid, false);
  }
});

test("requires a PPTX filename", () => {
  assert.equal(parsePresentationDataUrl({ dataUrl: pptxDataUrl(), fileName: "slides.ppt" }).valid, false);
});
