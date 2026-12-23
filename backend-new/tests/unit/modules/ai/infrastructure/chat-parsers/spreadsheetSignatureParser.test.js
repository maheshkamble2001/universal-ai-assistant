import test from "node:test";
import assert from "node:assert/strict";
import { inspectSpreadsheetSignature } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/spreadsheetParser.js";

test("recognizes XLSX and ODS ZIP signatures and accepted CSV MIME types", () => {
  const zipBytes = Buffer.from("PK\u0003\u0004sample");
  assert.deepEqual(inspectSpreadsheetSignature({ mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", bytes: zipBytes }), { isXlsx: true, isOds: false, isCsv: false });
  assert.deepEqual(inspectSpreadsheetSignature({ mimeType: "application/vnd.oasis.opendocument.spreadsheet", bytes: zipBytes }), { isXlsx: false, isOds: true, isCsv: false });
  assert.deepEqual(inspectSpreadsheetSignature({ mimeType: "text/csv", bytes: Buffer.from("name,score\nA,1") }), { isXlsx: false, isOds: false, isCsv: true });
  assert.deepEqual(inspectSpreadsheetSignature({ mimeType: "application/csv", bytes: Buffer.from("name,score") }), { isXlsx: false, isOds: false, isCsv: true });
});

test("rejects unsupported MIME types, binary CSV and invalid inputs", () => {
  const zipBytes = Buffer.from("PK\u0003\u0004sample");
  assert.deepEqual(inspectSpreadsheetSignature({ mimeType: "application/octet-stream", bytes: zipBytes }), { isXlsx: false, isOds: false, isCsv: false });
  assert.deepEqual(inspectSpreadsheetSignature({ mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", bytes: Buffer.from("not a zip") }), { isXlsx: false, isOds: false, isCsv: false });
  assert.deepEqual(inspectSpreadsheetSignature({ mimeType: "text/csv", bytes: Buffer.from([0x61, 0x00, 0x62]) }), { isXlsx: false, isOds: false, isCsv: false });
  assert.deepEqual(inspectSpreadsheetSignature({ mimeType: "text/csv", bytes: "name,score" }), { isXlsx: false, isOds: false, isCsv: false });
  assert.deepEqual(inspectSpreadsheetSignature({ mimeType: 123, bytes: Buffer.from("x") }), { isXlsx: false, isOds: false, isCsv: false });
});
