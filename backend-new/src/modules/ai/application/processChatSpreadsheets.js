import { extractSpreadsheetContent, inspectSpreadsheetSignature } from "../infrastructure/chat-parsers/spreadsheetParser.js";
import { parseSpreadsheetDataUrl } from "../infrastructure/chat-parsers/spreadsheetInputParser.js";

const MAX_EXTRACTED_CHARS = 100_000;
const MAX_SPREADSHEETS = 5;
const MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_SPREADSHEET_BYTES = 20 * 1024 * 1024;

export async function processChatSpreadsheets({
  rawSpreadsheets = [],
  spreadsheetsProvided = false,
  totalExtractedChars = 0,
  recordEvent = async () => {},
  parseInput = parseSpreadsheetDataUrl,
  inspectSignature = inspectSpreadsheetSignature,
  extractContent = extractSpreadsheetContent,
} = {}) {
  const spreadsheets = [];
  const inputs = Array.isArray(rawSpreadsheets) ? rawSpreadsheets : [];
  let totalSpreadsheetBytes = 0;
  const record = async (action, outcome, details = {}) => {
    try { await recordEvent(action, outcome, details); }
    catch { /* spreadsheet audit must never interrupt Chat AI */ }
  };
  const fail = async (code, message, statusCode = 400, details = {}) => {
    await record("ai.chat.spreadsheet.validation_failed", "FAILURE", { ...details, code });
    throw Object.assign(new Error(message), { code, statusCode });
  };

  if (spreadsheetsProvided && (!Array.isArray(rawSpreadsheets) || inputs.length < 1 || inputs.length > MAX_SPREADSHEETS)) {
    await fail("CHAT_SPREADSHEET_COUNT_INVALID", "Attach between 1 and 5 spreadsheets.");
  }

  for (let index = 0; index < inputs.length; index += 1) {
    const item = inputs[index];
    const parsed = parseInput(item, index);
    const { typeValid, fileName, mimeType, bytes, isBase64Valid } = parsed;
    if (!typeValid) await fail("CHAT_SPREADSHEET_TYPE_INVALID", "Upload CSV or XLSX spreadsheets only.", 400, { fileName });
    if (!isBase64Valid) await fail("CHAT_SPREADSHEET_INVALID", "Spreadsheet data is malformed.", 400, { fileName, mimeType });
    if (bytes.length > MAX_SPREADSHEET_BYTES || (totalSpreadsheetBytes += bytes.length) > MAX_TOTAL_SPREADSHEET_BYTES) {
      await fail("CHAT_SPREADSHEET_TOO_LARGE", "Each spreadsheet must be 10 MB or smaller and all spreadsheets together must be 20 MB or smaller.", 413, { fileName, mimeType, sizeBytes: bytes.length });
    }
    const { isXlsx, isOds, isCsv } = inspectSignature({ mimeType, bytes });
    if (!(isXlsx || isOds || isCsv)) await fail("CHAT_SPREADSHEET_SIGNATURE_INVALID", "Spreadsheet content does not match its declared file type.", 400, { fileName, mimeType });

    await record("ai.chat.spreadsheet.received", "SUCCESS", { inputType: "spreadsheet", fileName, mimeType, sizeBytes: bytes.length });
    await record("ai.chat.spreadsheet.validated", "SUCCESS", { inputType: "spreadsheet", fileName, mimeType, sizeBytes: bytes.length });
    await record("ai.chat.spreadsheet.extraction_started", "STARTED", { fileName, mimeType });
    try {
      const { extractedText: parsedText, rowCount, sheetCount, columnCount } = await extractContent({ bytes, isOds, isXlsx });
      const extractedText = parsedText.trim();
      if (!extractedText || rowCount === 0) throw Object.assign(new Error("No spreadsheet rows were found."), { code: "CHAT_SPREADSHEET_EMPTY" });
      if (totalExtractedChars + extractedText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Combined extracted file text exceeds the 100,000 character limit."), { code: "CHAT_SPREADSHEET_TEXT_TOO_LARGE", statusCode: 413 });
      totalExtractedChars += extractedText.length;
      spreadsheets.push({ fileName, mimeType, text: extractedText, sizeBytes: bytes.length, rowCount, sheetCount, columnCount, inputType: "spreadsheet" });
      await record("ai.chat.spreadsheet.extracted", "SUCCESS", { fileName, mimeType, rowCount, sheetCount, columnCount, extractedCharacters: extractedText.length });
    } catch (error) {
      await record("ai.chat.spreadsheet.extraction_failed", "FAILURE", { fileName, mimeType, code: error?.code || "CHAT_SPREADSHEET_EXTRACTION_FAILED" });
      throw Object.assign(error, { code: error?.code || "CHAT_SPREADSHEET_EXTRACTION_FAILED" });
    }
  }

  return { spreadsheets, totalSpreadsheetBytes, totalExtractedChars };
}
