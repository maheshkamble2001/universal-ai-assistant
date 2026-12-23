import test from "node:test";
import assert from "node:assert/strict";
import { parseSpreadsheetDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/spreadsheetInputParser.js";

test("parses supported CSV, XLSX and ODS data URLs", () => {
  for (const mimeType of [
    "text/csv",
    "application/csv",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.oasis.opendocument.spreadsheet",
  ]) {
    const bytes = Buffer.from("spreadsheet-data");
    const parsed = parseSpreadsheetDataUrl({
      fileName: "../sales report.csv",
      dataUrl: "data:" + mimeType + ";base64," + bytes.toString("base64"),
    }, 0);
    assert.equal(parsed.typeValid, true);
    assert.equal(parsed.mimeType, mimeType);
    assert.equal(parsed.isBase64Valid, true);
    assert.deepEqual(parsed.bytes, bytes);
    assert.equal(parsed.fileName, ".._sales_report.csv");
  }
});

test("rejects unsupported MIME types and malformed data URL syntax", () => {
  const parsed = parseSpreadsheetDataUrl({
    fileName: "data.csv",
    dataUrl: "data:text/plain;base64,QQ==",
  });
  assert.equal(parsed.typeValid, false);
  assert.equal(parsed.mimeType, "");
  assert.equal(parsed.bytes.length, 0);
  assert.equal(parsed.isBase64Valid, false);
});

test("rejects empty and non-canonical Base64 payloads", () => {
  const empty = parseSpreadsheetDataUrl({ fileName: "empty.csv", dataUrl: "data:text/csv;base64," });
  assert.equal(empty.typeValid, false);
  assert.equal(empty.isBase64Valid, false);

  const invalid = parseSpreadsheetDataUrl({ fileName: "bad.csv", dataUrl: "data:text/csv;base64,QQ" });
  assert.equal(invalid.typeValid, false);
  assert.equal(invalid.isBase64Valid, false);
});

test("uses indexed default filenames and sanitizes long names", () => {
  const bytes = Buffer.from("x");
  const parsed = parseSpreadsheetDataUrl({
    dataUrl: "data:text/csv;base64," + bytes.toString("base64"),
  }, 2);
  assert.equal(parsed.fileName, "spreadsheet-3");
  const longName = parseSpreadsheetDataUrl({
    fileName: "a".repeat(140) + ".csv",
    dataUrl: "data:text/csv;base64," + bytes.toString("base64"),
  });
  assert.equal(longName.fileName.length, 120);
});
