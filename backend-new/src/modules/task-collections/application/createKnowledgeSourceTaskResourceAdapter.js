import path from "node:path";
import { parseStorageFileReference } from "../../storage/application/storageFileReference.js";

const ALLOWED_CONTENT_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
]);

function fail(message, code = "KNOWLEDGE_SOURCE_INVALID_INPUT", statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}

/**
 * Reads only authenticated-user-owned text files through the existing storage
 * provider manager. No arbitrary paths, URLs, or provider credentials accepted.
 */
export function createKnowledgeSourceTaskResourceAdapter({ storageProviderManager, maxBytes = 64_000, maxCharacters = 50_000 } = {}) {
  if (!storageProviderManager || typeof storageProviderManager.getFile !== "function") {
    throw new TypeError("A storage provider manager is required.");
  }
  return Object.freeze({
    resourceType: "KNOWLEDGE_SOURCE",
    resourceKey: "user-storage",
    capabilities: Object.freeze(["READ_TEXT_DOCUMENT"]),
    async execute({ operation, input = {}, context = {} } = {}) {
      if (String(operation || "").trim().toUpperCase() !== "READ_TEXT_DOCUMENT") {
        fail("This Knowledge Source operation is not supported.", "KNOWLEDGE_SOURCE_OPERATION_NOT_ALLOWED", 403);
      }
      const ownerUserId = Number(context.ownerUserId);
      if (!Number.isSafeInteger(ownerUserId) || ownerUserId < 1) {
        fail("Authenticated task owner context is required.", "KNOWLEDGE_SOURCE_OWNER_REQUIRED", 403);
      }
      const reference = parseStorageFileReference(input.fileId, ownerUserId);
      if (!reference) fail("The file reference is invalid or does not belong to this user.", "KNOWLEDGE_SOURCE_FILE_FORBIDDEN", 403);
      const maxAllowed = Math.min(maxCharacters, 50_000);
      const requestedMax = input.maxCharacters === undefined ? maxAllowed : Number(input.maxCharacters);
      if (!Number.isSafeInteger(requestedMax) || requestedMax < 1 || requestedMax > maxAllowed) {
        fail("maxCharacters must be between 1 and " + maxAllowed + ".");
      }
      const file = await storageProviderManager.getFile({ key: reference.key }, reference.providerId);
      const body = Buffer.isBuffer(file?.body) ? file.body : Buffer.from(file?.body || []);
      if (body.length > maxBytes) fail("Knowledge document exceeds the allowed read size.", "KNOWLEDGE_SOURCE_FILE_TOO_LARGE", 413);
      const extension = path.extname(reference.key).toLowerCase();
      const inferredContentType = ({ ".txt": "text/plain", ".md": "text/markdown", ".csv": "text/csv", ".json": "application/json" })[extension] || "application/octet-stream";
      const contentType = String(file?.contentType || inferredContentType).split(";")[0].trim().toLowerCase();
      if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
        fail("Only plain text, Markdown, CSV, and JSON knowledge files can be read.", "KNOWLEDGE_SOURCE_CONTENT_TYPE_UNSUPPORTED", 415);
      }
      const text = body.toString("utf8");
      if (text.includes("\uFFFD")) fail("Knowledge document is not valid UTF-8 text.", "KNOWLEDGE_SOURCE_ENCODING_UNSUPPORTED", 415);
      return {
        fileName: reference.key.split("/").pop(),
        contentType,
        size: body.length,
        text: text.slice(0, requestedMax),
        truncated: text.length > requestedMax,
      };
    },
  });
}
