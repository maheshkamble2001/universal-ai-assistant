const IMAGE_MIME_TYPES = Object.freeze([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

const DIRECT_FILE_MIME_TYPES = Object.freeze([
  "application/pdf",
  ...IMAGE_MIME_TYPES,
]);

const UNSUPPORTED_DIRECT_MIME_TYPES = Object.freeze([
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/webm",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

/**
 * Direct Messages API capabilities used by Aether's Claude Haiku 5.5 adapter.
 * This deliberately excludes modalities that require a separate processor.
 */
export const CLAUDE_HAIKU_5_5_CAPABILITIES = Object.freeze({
  provider: "anthropic",
  model: "claude-haiku-5-5",
  input: Object.freeze({
    text: true,
    images: IMAGE_MIME_TYPES,
    pdf: true,
    structuredData: "JSON-serializable data must be serialized into text content.",
    tools: true,
    directAudio: false,
    directVideo: false,
    directOfficeDocuments: false,
    arbitraryUrlFetching: false,
  }),
  output: Object.freeze({
    text: true,
    toolUse: true,
    structuredJsonSchema: false,
    audio: false,
    video: false,
    generatedFiles: false,
  }),
  directFileMimeTypes: DIRECT_FILE_MIME_TYPES,
  unsupportedDirectMimeTypes: UNSUPPORTED_DIRECT_MIME_TYPES,
});

export function classifyClaudeHaikuInput({ mimeType, kind } = {}) {
  if (kind === "text" || kind === "structured_text") {
    return Object.freeze({ supported: true, inputType: "text", requiresConversion: kind === "structured_text" });
  }

  const normalizedMime = typeof mimeType === "string" ? mimeType.trim().toLowerCase() : "";
  if (IMAGE_MIME_TYPES.includes(normalizedMime)) {
    return Object.freeze({ supported: true, inputType: "image", requiresConversion: false });
  }
  if (normalizedMime === "application/pdf") {
    return Object.freeze({ supported: true, inputType: "pdf", requiresConversion: false });
  }

  return Object.freeze({
    supported: false,
    inputType: "unsupported",
    requiresConversion: false,
    reason: "Claude Haiku 5.5 Messages API does not directly accept this input format.",
  });
}

export function isClaudeHaikuOutputBlockSupported(type) {
  return type === "text" || type === "tool_use";
}
