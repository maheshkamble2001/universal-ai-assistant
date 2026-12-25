import { parseDeveloperProjectDataUrl } from "../infrastructure/chat-parsers/developerProjectInputParser.js";
import { extractDeveloperProjectTar, extractDeveloperProjectZip } from "../infrastructure/chat-parsers/developerArchiveParser.js";

const MAX_PROJECTS = 1;
const MAX_PROJECT_BYTES = 15 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;

export async function processChatDeveloperProjects({
  rawDeveloperProjects = [],
  developerProjectsProvided = false,
  totalExtractedChars = 0,
  recordEvent = async () => {},
  parseInput = parseDeveloperProjectDataUrl,
  extractZip = extractDeveloperProjectZip,
  extractTar = extractDeveloperProjectTar,
  repositoryArchiveUnderstandingService = null,
} = {}) {
  const developerProjects = [];
  const inputs = Array.isArray(rawDeveloperProjects) ? rawDeveloperProjects : [];
  let totalDeveloperProjectBytes = 0;

  const record = async (action, outcome, details = {}) => {
    try { await recordEvent(action, outcome, details); }
    catch { /* developer-project audit must never interrupt Chat AI */ }
  };
  const fail = async (code, message, statusCode = 400, details = {}) => {
    await record("ai.chat.developer_project.validation_failed", "FAILURE", { ...details, code });
    throw Object.assign(new Error(message), { code, statusCode });
  };

  if (developerProjectsProvided && (!Array.isArray(rawDeveloperProjects) || inputs.length !== MAX_PROJECTS)) {
    await fail("CHAT_DEVELOPER_PROJECT_COUNT_INVALID", "Attach one project ZIP at a time.");
  }

  for (const [index, item] of inputs.entries()) {
    const parsed = parseInput(item, index);
    const { fileName, archiveType, mimeType, bytes } = parsed;
    if (!parsed.typeValid) {
      await fail("CHAT_DEVELOPER_PROJECT_TYPE_INVALID", "Upload a ZIP, TAR or TAR.GZ project archive. 7Z is not supported yet.", 400, { fileName });
    }

    totalDeveloperProjectBytes += bytes.length;
    if (!bytes.length || !parsed.isBase64Valid || bytes.length > MAX_PROJECT_BYTES || totalDeveloperProjectBytes > MAX_PROJECT_BYTES) {
      await fail("CHAT_DEVELOPER_PROJECT_TOO_LARGE", "Project archives must be 15 MB or smaller.", 413, { fileName, sizeBytes: bytes.length });
    }
    if (!parsed.signatureValid) {
      await fail("CHAT_DEVELOPER_PROJECT_SIGNATURE_INVALID", "The uploaded file signature does not match ZIP, TAR or TAR.GZ.", 400, { fileName, mimeType });
    }

    await record("ai.chat.developer_project.received", "SUCCESS", { inputType: "developer_project_archive", fileName, sizeBytes: bytes.length });
    await record("ai.chat.developer_project.validated", "SUCCESS", { inputType: "developer_project_archive", fileName, sizeBytes: bytes.length });
    await record("ai.chat.developer_project.extraction_started", "STARTED", { fileName });

    try {
      const extracted = archiveType === "zip" && typeof repositoryArchiveUnderstandingService?.understandBuffer === "function"
        ? await (async () => {
          const understood = await repositoryArchiveUnderstandingService.understandBuffer({ bytes, fileName });
          const repository = understood.repository;
          return {
            text: repository.text,
            includedFiles: repository.summary.includedFiles,
            skippedEntries: repository.summary.skippedFiles,
            expandedBytes: understood.archive.totalExtractedBytes,
            fileTree: repository.fileTree,
            repositorySummary: repository.summary,
          };
        })()
        : archiveType === "zip"
          ? extractZip(bytes)
          : extractTar(bytes, archiveType === "tar.gz");
      if (totalExtractedChars + extracted.text.length > MAX_EXTRACTED_CHARS) {
        throw Object.assign(new Error("Combined extracted files exceed the 100,000 character limit."), {
          code: "CHAT_DEVELOPER_PROJECT_TEXT_TOO_LARGE",
          statusCode: 413,
        });
      }
      totalExtractedChars += extracted.text.length;
      developerProjects.push({
        fileName, mimeType, text: extracted.text, sizeBytes: bytes.length,
        includedFiles: extracted.includedFiles, skippedEntries: extracted.skippedEntries,
        expandedBytes: extracted.expandedBytes,
        ...(extracted.fileTree ? { fileTree: extracted.fileTree, repositorySummary: extracted.repositorySummary } : {}),
        inputType: "developer_project", archiveType,
      });
      await record("ai.chat.developer_project.extracted", "SUCCESS", {
        fileName, includedFiles: extracted.includedFiles, skippedEntries: extracted.skippedEntries,
        expandedBytes: extracted.expandedBytes, extractedCharacters: extracted.text.length,
      });
    } catch (error) {
      await record("ai.chat.developer_project.extraction_failed", "FAILURE", {
        fileName, code: error?.code || "CHAT_DEVELOPER_PROJECT_EXTRACTION_FAILED",
      });
      throw Object.assign(error, { code: error?.code || "CHAT_DEVELOPER_PROJECT_EXTRACTION_FAILED" });
    }
  }

  return { developerProjects, totalDeveloperProjectBytes, totalExtractedChars };
}
