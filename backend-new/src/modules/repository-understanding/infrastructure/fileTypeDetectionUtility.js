import path from "node:path";

const SOURCE_EXTENSIONS = new Set([
  ".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".py", ".java", ".c", ".h", ".cpp", ".hpp",
  ".cs", ".go", ".rs", ".php", ".rb", ".kt", ".swift", ".dart", ".vue", ".svelte", ".prisma",
  ".graphql", ".sh", ".bash", ".ps1", ".bat", ".sql"
]);
const CONFIG_EXTENSIONS = new Set([".json", ".jsonc", ".yaml", ".yml", ".toml", ".ini", ".env", ".properties", ".xml"]);
const DOCUMENT_EXTENSIONS = new Set([".pdf", ".docx", ".odt", ".rtf", ".txt", ".md", ".mdx", ".rst", ".log"]);
const SPREADSHEET_EXTENSIONS = new Set([".xlsx", ".ods", ".csv", ".tsv"]);
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".tif", ".tiff"]);
const AUDIO_EXTENSIONS = new Set([".mp3", ".wav", ".ogg", ".flac", ".m4a", ".aac"]);
const VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".webm", ".mkv", ".avi"]);
const MIME_BY_EXTENSION = Object.freeze({
  ".js": "text/javascript", ".jsx": "text/javascript", ".ts": "text/typescript", ".tsx": "text/typescript",
  ".py": "text/x-python", ".java": "text/x-java", ".cs": "text/x-csharp", ".go": "text/x-go",
  ".rs": "text/x-rust", ".json": "application/json", ".jsonc": "application/json", ".xml": "application/xml",
  ".yaml": "application/yaml", ".yml": "application/yaml", ".toml": "application/toml", ".ini": "text/plain",
  ".md": "text/markdown", ".mdx": "text/markdown", ".txt": "text/plain", ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".odt": "application/vnd.oasis.opendocument.text",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ods": "application/vnd.oasis.opendocument.spreadsheet", ".csv": "text/csv", ".tsv": "text/tab-separated-values",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".wav": "audio/wav",
  ".ogg": "audio/ogg", ".flac": "audio/flac", ".mp4": "video/mp4", ".webm": "video/webm",
  ".zip": "application/zip", ".rtf": "application/rtf"
});

function hasPrefix(bytes, values) {
  return values.some((value) => { const signature = Buffer.from(value, "latin1"); return bytes.subarray(0, signature.length).equals(signature); });
}

function isUtf8Text(bytes) {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

function classifyByExtension(extension) {
  if (extension === ".zip") return { category: "archive", parser: "zip-extraction", mimeType: "application/zip" };
  if (extension === ".pdf") return { category: "document", parser: "pdf-parser", mimeType: MIME_BY_EXTENSION[extension] };
  if (extension === ".docx" || extension === ".odt" || extension === ".rtf" || extension === ".txt" || extension === ".md" || extension === ".mdx" || extension === ".rst" || extension === ".log") {
    return { category: "document", parser: "document-parser", mimeType: MIME_BY_EXTENSION[extension] ?? "text/plain" };
  }
  if (extension === ".xlsx" || extension === ".ods" || extension === ".csv" || extension === ".tsv") {
    return { category: "spreadsheet", parser: "spreadsheet-parser", mimeType: MIME_BY_EXTENSION[extension] ?? "text/tab-separated-values" };
  }
  if (SOURCE_EXTENSIONS.has(extension)) return { category: "source-code", parser: "developer-source-parser", mimeType: MIME_BY_EXTENSION[extension] ?? "text/plain" };
  if (CONFIG_EXTENSIONS.has(extension)) return { category: "structured-data", parser: "structured-data-parser", mimeType: MIME_BY_EXTENSION[extension] ?? "text/plain" };
  if (IMAGE_EXTENSIONS.has(extension)) return { category: "image", parser: "image-parser", mimeType: MIME_BY_EXTENSION[extension] ?? "application/octet-stream" };
  if (AUDIO_EXTENSIONS.has(extension)) return { category: "audio", parser: "audio-parser", mimeType: MIME_BY_EXTENSION[extension] ?? "application/octet-stream" };
  if (VIDEO_EXTENSIONS.has(extension)) return { category: "video", parser: "video-parser", mimeType: MIME_BY_EXTENSION[extension] ?? "application/octet-stream" };
  return null;
}

export function createFileTypeDetectionUtility() {
  function detect({ fileName, bytes, declaredMimeType = "" } = {}) {
    if (typeof fileName !== "string" || !fileName.trim()) {
      throw new TypeError("A file name is required for file type detection.");
    }
    if (!Buffer.isBuffer(bytes)) {
      throw new TypeError("File bytes must be supplied as a Buffer.");
    }

    const safeName = path.basename(fileName.replace(/\\/g, "/"));
    const extension = path.extname(safeName).toLowerCase() || null;
    const prefix = bytes.subarray(0, 16);
    let detected = null;
    let confidence = "extension";
    let evidence = "file-extension";

    if (bytes.subarray(0, 5).toString("ascii") === "%PDF-") {
      detected = { category: "document", parser: "pdf-parser", mimeType: "application/pdf" };
      confidence = "signature"; evidence = "pdf-signature";
    } else if (hasPrefix(bytes, ["\x89PNG\r\n\x1a\n"])) {
      detected = { category: "image", parser: "image-parser", mimeType: "image/png" };
      confidence = "signature"; evidence = "png-signature";
    } else if (prefix.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
      detected = { category: "image", parser: "image-parser", mimeType: "image/jpeg" };
      confidence = "signature"; evidence = "jpeg-signature";
    } else if (hasPrefix(bytes, ["GIF87a", "GIF89a"])) {
      detected = { category: "image", parser: "image-parser", mimeType: "image/gif" };
      confidence = "signature"; evidence = "gif-signature";
    } else if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") {
      detected = { category: "image", parser: "image-parser", mimeType: "image/webp" };
      confidence = "signature"; evidence = "webp-signature";
    } else if (bytes.subarray(0, 2).toString("ascii") === "PK") {
      detected = classifyByExtension(extension);
      if (!detected || !["archive", "document", "spreadsheet"].includes(detected.category)) {
        detected = { category: "archive", parser: "zip-extraction", mimeType: "application/zip" };
      }
      confidence = "signature"; evidence = "zip-container-signature";
    } else if (bytes.subarray(0, 3).toString("ascii") === "ID3" || (bytes.length > 1 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) {
      detected = { category: "audio", parser: "audio-parser", mimeType: "audio/mpeg" };
      confidence = "signature"; evidence = "mpeg-audio-signature";
    } else if (bytes.length >= 12 && bytes.subarray(4, 8).toString("ascii") === "ftyp") {
      detected = { category: "video", parser: "video-parser", mimeType: "video/mp4" };
      confidence = "signature"; evidence = "iso-bmff-signature";
    } else if (bytes.subarray(0, 4).toString("ascii") === "OggS") {
      detected = { category: "audio", parser: "audio-parser", mimeType: "audio/ogg" };
      confidence = "signature"; evidence = "ogg-signature";
    } else if (bytes.subarray(0, 4).toString("ascii") === "fLaC") {
      detected = { category: "audio", parser: "audio-parser", mimeType: "audio/flac" };
      confidence = "signature"; evidence = "flac-signature";
    }

    if (!detected && isUtf8Text(bytes)) {
      const text = bytes.toString("utf8").trimStart();
      if (extension === ".json" || extension === ".jsonc" || /^[{[]/.test(text)) {
        detected = { category: "structured-data", parser: "structured-data-parser", mimeType: "application/json" };
        confidence = extension ? "extension-and-content" : "content"; evidence = "json-like-text";
      } else if (extension === ".xml" || /^<\?xml\b|^<[A-Za-z_:]/.test(text)) {
        detected = { category: "structured-data", parser: "structured-data-parser", mimeType: "application/xml" };
        confidence = extension ? "extension-and-content" : "content"; evidence = "xml-like-text";
      } else {
        detected = classifyByExtension(extension);
        if (!detected) detected = { category: "text", parser: "text-decoder", mimeType: "text/plain" };
      }
    }

    if (!detected) detected = { category: "binary", parser: null, mimeType: "application/octet-stream" };
    const extensionMismatch = Boolean(extension && MIME_BY_EXTENSION[extension] && detected.mimeType !== MIME_BY_EXTENSION[extension]);
    return Object.freeze({
      fileName: safeName,
      extension,
      category: detected.category,
      parser: detected.parser,
      mimeType: detected.mimeType,
      confidence,
      evidence,
      isTextual: ["source-code", "structured-data", "document", "spreadsheet", "text"].includes(detected.category),
      supportedForExtraction: detected.parser !== null,
      declaredMimeType: typeof declaredMimeType === "string" ? declaredMimeType : "",
      extensionMismatch
    });
  }

  return Object.freeze({ detect });
}
