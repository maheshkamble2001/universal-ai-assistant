import { parseStructuredDataContent } from "../infrastructure/chat-parsers/structuredDataParser.js";
import { parseStructuredDataInput } from "../infrastructure/chat-parsers/structuredDataInputParser.js";

const MAX_EXTRACTED_CHARS = 100_000;
const MAX_STRUCTURED_FILES = 5;
const MAX_STRUCTURED_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_STRUCTURED_BYTES = 10 * 1024 * 1024;

export async function processChatStructuredData({
  rawStructuredData = [],
  structuredDataProvided = false,
  totalExtractedChars = 0,
  recordEvent = async () => {},
  parseInput = parseStructuredDataInput,
  parseContent = parseStructuredDataContent,
} = {}) {
  const structuredData = [];
  const inputs = Array.isArray(rawStructuredData) ? rawStructuredData : [];
  let totalStructuredDataBytes = 0;
  const record = async (action, outcome, details = {}) => {
    try { await recordEvent(action, outcome, details); }
    catch { /* structured-data audit must never interrupt Chat AI */ }
  };
  const fail = async (code, message, statusCode = 400, details = {}) => {
    await record("ai.chat.structured_data.validation_failed", "FAILURE", { ...details, code });
    throw Object.assign(new Error(message), { code, statusCode });
  };

  if (structuredDataProvided && (!Array.isArray(rawStructuredData) || inputs.length < 1 || inputs.length > MAX_STRUCTURED_FILES)) {
    await fail("CHAT_STRUCTURED_DATA_COUNT_INVALID", "Attach between 1 and 5 JSON or XML files.");
  }

  for (const [index, item] of inputs.entries()) {
    const parsedInput = parseInput(item, index);
    const { fileName, extension, mimeType, bytes, hasSupportedDataUrl, isBase64Valid, isJson, isXml } = parsedInput;
    if (!hasSupportedDataUrl || ![".json", ".xml"].includes(extension)) {
      await fail("CHAT_STRUCTURED_DATA_TYPE_INVALID", "Upload JSON or XML files only.", 400, { fileName });
    }
    if (!isBase64Valid) {
      await fail("CHAT_STRUCTURED_DATA_INVALID", "Structured data file is malformed.", 400, { fileName, mimeType });
    }
    totalStructuredDataBytes += bytes.length;
    if (bytes.length > MAX_STRUCTURED_FILE_BYTES || totalStructuredDataBytes > MAX_TOTAL_STRUCTURED_BYTES) {
      await fail("CHAT_STRUCTURED_DATA_TOO_LARGE", "Each JSON/XML file must be 5 MB or smaller and all structured data files together must be 10 MB or smaller.", 413, { fileName, mimeType, sizeBytes: bytes.length });
    }
    if (!isJson && !isXml) {
      await fail("CHAT_STRUCTURED_DATA_MIME_MISMATCH", "The file extension and content type do not match.", 400, { fileName, mimeType });
    }
    await record("ai.chat.structured_data.received", "SUCCESS", { inputType: "structured_data", fileName, extension, mimeType, sizeBytes: bytes.length });
    await record("ai.chat.structured_data.validated", "SUCCESS", { inputType: "structured_data", fileName, extension, sizeBytes: bytes.length });
    await record("ai.chat.structured_data.parsing_started", "STARTED", { fileName, format: extension.slice(1) });
    try {
      const { canonicalText, metrics } = parseContent(bytes, isJson);
      if (!canonicalText || canonicalText.length > MAX_EXTRACTED_CHARS || totalExtractedChars + canonicalText.length > MAX_EXTRACTED_CHARS) {
        throw Object.assign(new Error("Structured data text exceeds the 100,000 character combined extraction limit."), { code: "CHAT_STRUCTURED_DATA_TEXT_TOO_LARGE", statusCode: 413 });
      }
      totalExtractedChars += canonicalText.length;
      structuredData.push({ fileName, mimeType, text: canonicalText, sizeBytes: bytes.length, inputType: "structured_data", format: extension.slice(1), metrics });
      await record("ai.chat.structured_data.parsed", "SUCCESS", { fileName, format: extension.slice(1), ...metrics, extractedCharacters: canonicalText.length });
    } catch (error) {
      await record("ai.chat.structured_data.parsing_failed", "FAILURE", { fileName, format: extension.slice(1), code: error?.code || "CHAT_STRUCTURED_DATA_PARSE_FAILED" });
      throw Object.assign(error, { code: error?.code || "CHAT_STRUCTURED_DATA_PARSE_FAILED" });
    }
  }

  return { structuredData, totalStructuredDataBytes, totalExtractedChars };
}
