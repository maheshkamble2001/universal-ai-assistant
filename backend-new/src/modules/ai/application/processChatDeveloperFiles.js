import { parseDeveloperFileDataUrl } from "../infrastructure/chat-parsers/developerFileInputParser.js";
import { extractDeveloperSourceFile } from "../infrastructure/chat-parsers/developerFileParser.js";

const MAX_FILES = 50;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;

export async function processChatDeveloperFiles({
  rawDeveloperFiles = [],
  developerFilesProvided = false,
  totalExtractedChars = 0,
  recordEvent = async () => {},
  parseInput = parseDeveloperFileDataUrl,
  extractFile = extractDeveloperSourceFile,
} = {}) {
  const developerFiles = [];
  const inputs = Array.isArray(rawDeveloperFiles) ? rawDeveloperFiles : [];
  let totalDeveloperFileBytes = 0;
  const record = async (action, outcome, details = {}) => {
    try { await recordEvent(action, outcome, details); }
    catch { /* developer-file audit must never interrupt Chat AI */ }
  };
  const fail = async (code, message, statusCode = 400, details = {}) => {
    await record("ai.chat.developer_file.validation_failed", "FAILURE", { ...details, code });
    throw Object.assign(new Error(message), { code, statusCode });
  };

  if (developerFilesProvided && (!Array.isArray(rawDeveloperFiles) || inputs.length < 1 || inputs.length > MAX_FILES)) {
    await fail("CHAT_DEVELOPER_FILE_COUNT_INVALID", "Attach between 1 and 50 developer files.");
  }

  for (const [index, item] of inputs.entries()) {
    const parsed = parseInput(item, index);
    const { typeValid, fileName, safeRelativePath, bytes, isBase64Valid } = parsed;
    if (!typeValid) {
      await fail("CHAT_DEVELOPER_FILE_TYPE_INVALID", "This developer file type is not supported or may contain secrets.", 400, { fileName });
    }
    totalDeveloperFileBytes += bytes.length;
    if (!isBase64Valid || bytes.length > MAX_FILE_BYTES || totalDeveloperFileBytes > MAX_TOTAL_BYTES) {
      await fail("CHAT_DEVELOPER_FILE_TOO_LARGE", "Each developer file must be 2 MB or smaller and all developer files together must be 20 MB or smaller.", 413, { fileName, sizeBytes: bytes.length });
    }
    await record("ai.chat.developer_file.received", "SUCCESS", { inputType: "developer_file", fileName, sizeBytes: bytes.length });
    await record("ai.chat.developer_file.validated", "SUCCESS", { inputType: "developer_file", fileName, sizeBytes: bytes.length });
    await record("ai.chat.developer_file.extraction_started", "STARTED", { fileName });
    try {
      const text = extractFile(bytes);
      if (totalExtractedChars + text.length > MAX_EXTRACTED_CHARS) {
        throw Object.assign(new Error("Combined extracted source text exceeds the 100,000 character limit."), { code: "CHAT_DEVELOPER_FILE_TEXT_TOO_LARGE", statusCode: 413 });
      }
      totalExtractedChars += text.length;
      developerFiles.push({ fileName: safeRelativePath, mimeType: "application/octet-stream", text, sizeBytes: bytes.length, inputType: "developer_file" });
      await record("ai.chat.developer_file.extracted", "SUCCESS", { fileName, extractedCharacters: text.length });
    } catch (error) {
      await record("ai.chat.developer_file.extraction_failed", "FAILURE", { fileName, code: error?.code || "CHAT_DEVELOPER_FILE_EXTRACTION_FAILED" });
      throw Object.assign(error, { code: error?.code || "CHAT_DEVELOPER_FILE_EXTRACTION_FAILED" });
    }
  }

  return { developerFiles, totalDeveloperFileBytes, totalExtractedChars };
}
