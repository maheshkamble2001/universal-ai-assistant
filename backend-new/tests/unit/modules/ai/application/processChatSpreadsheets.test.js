import test from "node:test";
import assert from "node:assert/strict";
import { processChatSpreadsheets } from "../../../../../src/modules/ai/application/processChatSpreadsheets.js";

const validInput = (fileName = "data.csv", bytes = Buffer.from("csv")) => ({
  typeValid: true, fileName, mimeType: "text/csv", bytes, isBase64Valid: true,
});

test("extracts spreadsheet text and preserves metadata and lifecycle events", async () => {
  const events = [];
  const result = await processChatSpreadsheets({
    rawSpreadsheets: [{}],
    spreadsheetsProvided: true,
    totalExtractedChars: 4,
    parseInput: () => validInput(),
    inspectSignature: () => ({ isCsv: true, isXlsx: false, isOds: false }),
    extractContent: async () => ({ extractedText: "  cell values  ", rowCount: 2, sheetCount: 1, columnCount: 3 }),
    recordEvent: async (...args) => events.push(args),
  });
  assert.equal(result.totalSpreadsheetBytes, 3);
  assert.equal(result.totalExtractedChars, 15);
  assert.deepEqual(result.spreadsheets[0], {
    fileName: "data.csv", mimeType: "text/csv", text: "cell values", sizeBytes: 3,
    rowCount: 2, sheetCount: 1, columnCount: 3, inputType: "spreadsheet",
  });
  assert.deepEqual(events.map(([action]) => action), [
    "ai.chat.spreadsheet.received", "ai.chat.spreadsheet.validated",
    "ai.chat.spreadsheet.extraction_started", "ai.chat.spreadsheet.extracted",
  ]);
});

test("rejects invalid count and malformed input with existing error codes", async () => {
  await assert.rejects(
    processChatSpreadsheets({ rawSpreadsheets: [], spreadsheetsProvided: true }),
    (error) => error.code === "CHAT_SPREADSHEET_COUNT_INVALID" && error.statusCode === 400,
  );
  await assert.rejects(
    processChatSpreadsheets({ rawSpreadsheets: [{}], parseInput: () => ({ ...validInput(), isBase64Valid: false }) }),
    (error) => error.code === "CHAT_SPREADSHEET_INVALID" && error.statusCode === 400,
  );
});

test("rejects unsupported signatures and files over the per-file size limit", async () => {
  await assert.rejects(
    processChatSpreadsheets({ rawSpreadsheets: [{}], parseInput: () => validInput(), inspectSignature: () => ({}) }),
    (error) => error.code === "CHAT_SPREADSHEET_SIGNATURE_INVALID",
  );
  await assert.rejects(
    processChatSpreadsheets({ rawSpreadsheets: [{}], parseInput: () => validInput("large.csv", Buffer.alloc(10 * 1024 * 1024 + 1)) }),
    (error) => error.code === "CHAT_SPREADSHEET_TOO_LARGE" && error.statusCode === 413,
  );
});

test("rejects empty spreadsheets and combined extracted text over the limit", async () => {
  const dependencies = {
    rawSpreadsheets: [{}],
    parseInput: () => validInput(),
    inspectSignature: () => ({ isCsv: true }),
  };
  await assert.rejects(
    processChatSpreadsheets({ ...dependencies, extractContent: async () => ({ extractedText: " ", rowCount: 0 }) }),
    (error) => error.code === "CHAT_SPREADSHEET_EMPTY",
  );
  await assert.rejects(
    processChatSpreadsheets({ ...dependencies, totalExtractedChars: 99_995, extractContent: async () => ({ extractedText: "123456", rowCount: 1 }) }),
    (error) => error.code === "CHAT_SPREADSHEET_TEXT_TOO_LARGE" && error.statusCode === 413,
  );
});

test("keeps audit failures best-effort and preserves parser failures", async () => {
  await assert.rejects(
    processChatSpreadsheets({
      rawSpreadsheets: [{}], parseInput: () => validInput(),
      inspectSignature: () => ({ isCsv: true }),
      extractContent: async () => { throw new Error("parser unavailable"); },
      recordEvent: async () => { throw new Error("audit unavailable"); },
    }),
    (error) => error.code === "CHAT_SPREADSHEET_EXTRACTION_FAILED" && error.message === "parser unavailable",
  );
});
