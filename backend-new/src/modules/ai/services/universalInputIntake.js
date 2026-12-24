import { isIP } from "node:net";

export const UNIVERSAL_INPUT_LIMITS = Object.freeze({
  maxItems: 20,
  maxFileBytes: 25 * 1024 * 1024,
  maxTotalFileBytes: 100 * 1024 * 1024,
  maxTextCharacters: 100_000,
  maxStructuredDataBytes: 64 * 1024,
});

const MIME_MODALITIES = new Map([
  ["text/plain", "text"],
  ["text/markdown", "text"],
  ["text/csv", "structured"],
  ["application/json", "structured"],
  ["application/pdf", "document"],
  ["application/msword", "document"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "document"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "document"],
  ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "document"],
  ["image/jpeg", "image"],
  ["image/png", "image"],
  ["image/webp", "image"],
  ["image/gif", "image"],
  ["audio/mpeg", "audio"],
  ["audio/wav", "audio"],
  ["audio/ogg", "audio"],
  ["audio/webm", "audio"],
  ["video/mp4", "video"],
  ["video/webm", "video"],
  ["video/quicktime", "video"],
]);

function addError(errors, code, path, message) {
  errors.push({ code, path, message });
}

function isPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isPrivateOrLocalHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  const version = isIP(host);
  if (version === 4) {
    const [a, b] = host.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  if (version === 6) {
    return host === "::" || host === "::1" || host.startsWith("fc") ||
      host.startsWith("fd") || host.startsWith("fe8") || host.startsWith("fe9") ||
      host.startsWith("fea") || host.startsWith("feb") || host.startsWith("::ffff:");
  }
  return false;
}

function normalizeUrl(value, index, errors) {
  if (typeof value !== "string" || value.length > 2048) {
    addError(errors, "INVALID_URL", `urls[${index}]`, "URL must be a string up to 2048 characters.");
    return null;
  }
  try {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password ||
      !parsed.hostname || isPrivateOrLocalHost(parsed.hostname)) {
      addError(errors, "UNSAFE_URL", `urls[${index}]`, "Only public HTTP or HTTPS URLs without embedded credentials are accepted.");
      return null;
    }
    parsed.hash = "";
    return parsed.toString();
  } catch {
    addError(errors, "INVALID_URL", `urls[${index}]`, "URL is not a valid absolute HTTP or HTTPS address.");
    return null;
  }
}

/**
 * Validate and normalize heterogeneous input metadata into Aether's
 * provider-neutral intake contract. This layer does not fetch URLs, parse
 * files, inspect file bytes, or claim that a model can process a modality.
 */
export function normalizeUniversalAIInput(input, limits = UNIVERSAL_INPUT_LIMITS) {
  const errors = [];
  if (!isPlainObject(input)) {
    return { success: false, errors: [{ code: "INVALID_INPUT", path: "input", message: "Input must be a plain object." }] };
  }

  const text = input.text === undefined || input.text === null ? "" : input.text;
  const hasText = typeof text === "string" && text.trim().length > 0;
  if (typeof text !== "string" || text.length > limits.maxTextCharacters) {
    addError(errors, "INVALID_TEXT", "text", `Text must be a string up to ${limits.maxTextCharacters} characters.`);
  }

  const files = input.files === undefined ? [] : input.files;
  const urls = input.urls === undefined ? [] : input.urls;
  if (!Array.isArray(files)) addError(errors, "INVALID_FILES", "files", "Files must be an array.");
  if (!Array.isArray(urls)) addError(errors, "INVALID_URLS", "urls", "URLs must be an array.");

  const safeFiles = [];
  let totalFileBytes = 0;
  if (Array.isArray(files)) {
    files.forEach((file, index) => {
      const path = `files[${index}]`;
      if (!isPlainObject(file)) {
        addError(errors, "INVALID_FILE_DESCRIPTOR", path, "File descriptor must be a plain object.");
        return;
      }
      const { id, name, mimeType, sizeBytes, storageRef } = file;
      if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) {
        addError(errors, "INVALID_FILE_ID", `${path}.id`, "File ID must be an opaque identifier.");
      }
      if (typeof name !== "string" || !name.trim() || name.length > 255 || /[\\/\0-\x1f]/.test(name)) {
        addError(errors, "INVALID_FILE_NAME", `${path}.name`, "File name must be a safe name up to 255 characters.");
      }
      const normalizedMime = typeof mimeType === "string" ? mimeType.trim().toLowerCase() : "";
      const modality = MIME_MODALITIES.get(normalizedMime);
      if (!modality) addError(errors, "UNSUPPORTED_MIME_TYPE", `${path}.mimeType`, "File MIME type is not currently supported by the intake contract.");
      if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > limits.maxFileBytes) {
        addError(errors, "INVALID_FILE_SIZE", `${path}.sizeBytes`, `File size must be between 1 byte and ${limits.maxFileBytes} bytes.`);
      } else {
        totalFileBytes += sizeBytes;
      }
      if (typeof storageRef !== "string" || !/^[A-Za-z0-9_-]{1,256}$/.test(storageRef)) {
        addError(errors, "INVALID_STORAGE_REFERENCE", `${path}.storageRef`, "Storage reference must be an opaque identifier, not a path or URL.");
      }
      if (modality && typeof id === "string" && typeof name === "string" &&
        Number.isSafeInteger(sizeBytes) && sizeBytes > 0 && sizeBytes <= limits.maxFileBytes &&
        typeof storageRef === "string" && /^[A-Za-z0-9_-]{1,256}$/.test(storageRef)) {
        safeFiles.push({
          id,
          name: name.trim(),
          mimeType: normalizedMime,
          modality,
          sizeBytes,
          storageRef,
          processingStatus: "PENDING_PROCESSOR",
        });
      }
    });
  }

  if (totalFileBytes > limits.maxTotalFileBytes) {
    addError(errors, "TOTAL_FILE_SIZE_EXCEEDED", "files", `Combined file size must not exceed ${limits.maxTotalFileBytes} bytes.`);
  }

  const safeUrls = [];
  if (Array.isArray(urls)) urls.forEach((url, index) => {
    const normalized = normalizeUrl(url, index, errors);
    if (normalized) safeUrls.push({ url: normalized, modality: "external_reference", processingStatus: "PENDING_FETCH_POLICY" });
  });

  let structuredData = null;
  if (input.structuredData !== undefined && input.structuredData !== null) {
    if (!isPlainObject(input.structuredData) && !Array.isArray(input.structuredData)) {
      addError(errors, "INVALID_STRUCTURED_DATA", "structuredData", "Structured data must be a plain object or array.");
    } else {
      try {
        const serialized = JSON.stringify(input.structuredData);
        if (Buffer.byteLength(serialized, "utf8") > limits.maxStructuredDataBytes) {
          addError(errors, "STRUCTURED_DATA_TOO_LARGE", "structuredData", `Structured data must not exceed ${limits.maxStructuredDataBytes} bytes.`);
        } else {
          structuredData = JSON.parse(serialized);
        }
      } catch {
        addError(errors, "INVALID_STRUCTURED_DATA", "structuredData", "Structured data must be JSON-serializable.");
      }
    }
  }

  const itemCount = (hasText ? 1 : 0) + safeFiles.length + safeUrls.length +
    (structuredData === null ? 0 : 1);
  if (itemCount === 0) addError(errors, "EMPTY_INPUT", "input", "Provide text, at least one file, a URL, or structured data.");
  if (Array.isArray(files) && Array.isArray(urls) && files.length + urls.length > limits.maxItems) {
    addError(errors, "TOO_MANY_INPUT_ITEMS", "input", `A maximum of ${limits.maxItems} files and URLs may be supplied per request.`);
  }

  if (errors.length) return { success: false, errors };

  const modalities = new Set();
  if (hasText) modalities.add("text");
  if (structuredData !== null) modalities.add("structured");
  for (const file of safeFiles) modalities.add(file.modality);
  if (safeUrls.length) modalities.add("external_reference");

  const normalized = {
    schemaVersion: "1.0",
    text: text.trim(),
    structuredData,
    files: safeFiles,
    urls: safeUrls,
    modalities: [...modalities],
    requiresAdditionalProcessing: safeFiles.length > 0 || safeUrls.length > 0,
    readyForTextOnlyModel: safeFiles.length === 0 && safeUrls.length === 0,
  };

  return { success: true, data: normalized };
}


const CHAT_INPUT_FIELD_MODALITIES = Object.freeze({
  images: "image",
  image: "image",
  documents: "document",
  htmlDocuments: "document",
  ebook: "document",
  mhtml: "document",
  email: "document",
  outlookMsg: "document",
  pst: "document",
  mbox: "document",
  spreadsheets: "structured",
  structuredData: "structured",
  presentation: "document",
  developerProjects: "code",
  developerFiles: "code",
  audio: "audio",
  video: "video",
});

/**
 * Build a metadata-only inventory for the existing Chat API request.
 * This deliberately does not validate, transform, read, or reject legacy
 * payloads; the existing format-specific processors remain authoritative.
 */
export function classifyUniversalChatRequest(body = {}) {
  if (!isPlainObject(body)) {
    return { schemaVersion: "1.0", success: false, code: "INVALID_CHAT_REQUEST", modalities: [], itemCount: 0 };
  }

  const counts = Object.create(null);
  const sources = [];
  let itemCount = 0;

  for (const [field, modality] of Object.entries(CHAT_INPUT_FIELD_MODALITIES)) {
    const value = body[field];
    const count = Array.isArray(value) ? value.length : value ? 1 : 0;
    if (!count) continue;
    counts[modality] = (counts[modality] || 0) + count;
    itemCount += count;
    sources.push({ field, modality, count });
  }

  if (typeof body.message === "string" && body.message.trim()) {
    counts.text = (counts.text || 0) + 1;
    itemCount += 1;
    sources.push({ field: "message", modality: "text", count: 1 });
  }
  if (typeof body.websiteUrl === "string" && body.websiteUrl.trim()) {
    counts.external_reference = (counts.external_reference || 0) + 1;
    itemCount += 1;
    sources.push({ field: "websiteUrl", modality: "external_reference", count: 1 });
  }

  const modalities = Object.keys(counts);
  return {
    schemaVersion: "1.0",
    success: true,
    modalities,
    counts: { ...counts },
    sources,
    itemCount,
    hasMixedModalities: modalities.length > 1,
  };
}
