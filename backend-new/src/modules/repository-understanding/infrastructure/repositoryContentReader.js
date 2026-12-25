import fs from "node:fs/promises";
import path from "node:path";
import { createArchiveManifestUtility } from "./archiveManifestUtility.js";
import { createFileTypeDetectionUtility } from "./fileTypeDetectionUtility.js";
import { extractDeveloperSourceFile } from "../../ai/infrastructure/chat-parsers/developerFileParser.js";
import { parseStructuredDataContent } from "../../ai/infrastructure/chat-parsers/structuredDataParser.js";
import { inspectDocumentSignature } from "../../ai/infrastructure/chat-parsers/documentSignatureParser.js";
import { extractDocumentText } from "../../ai/infrastructure/chat-parsers/documentParser.js";
import { inspectSpreadsheetSignature, extractSpreadsheetContent } from "../../ai/infrastructure/chat-parsers/spreadsheetParser.js";

const SKIP_DIRECTORIES = new Set([
  ".git", ".svn", ".hg", "node_modules", "dist", "build", "coverage", ".next", ".nuxt",
  "vendor", "target", ".venv", "venv", "__pycache__", ".idea", ".vscode", ".cache",
  "out", "tmp", "temp"
]);
const SECRET_FILE = /(^|\/)(\.env(?!\.example$|\.sample$|\.template$)[^/]*|id_rsa|id_ed25519|credentials?(\.json)?|secrets?[^/]*|.*\.(pem|key|p12|pfx|keystore|jks|cer|crt))$/i;
const SECRET_SEGMENT = /(^|\/)(secrets?|credentials?)(\/|$)/i;
const SECRET_NAME = /(^|[-_.])(secret|credential|password|private[-_.]?key)([-_.]|$)/i;

function fail(message, code, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

function shouldSkipPath(relativePath) {
  const normalized = relativePath.replace(/\\\\/g, "/");
  const parts = normalized.split("/");
  const baseName = parts.at(-1) || "";
  return SECRET_FILE.test(normalized)
    || SECRET_SEGMENT.test(normalized)
    || SECRET_NAME.test(baseName)
    || parts.some((part) => SKIP_DIRECTORIES.has(part.toLowerCase()));
}

function trimText(value, maxCharacters) {
  return String(value ?? "").replace(/\u0000/g, "").trim().slice(0, maxCharacters);
}

export function createRepositoryContentReader({
  fileSystem = fs,
  manifestUtility = createArchiveManifestUtility({ fileSystem }),
  fileTypeUtility = createFileTypeDetectionUtility(),
  limits: customLimits = {},
} = {}) {
  const limits = Object.freeze({
    maxFiles: 300,
    maxFileBytes: 2 * 1024 * 1024,
    maxTotalReadBytes: 30 * 1024 * 1024,
    maxFileTextCharacters: 80_000,
    maxTotalTextCharacters: 200_000,
    ...customLimits,
  });
  for (const [name, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new TypeError(`Repository content reader limit ${name} must be a positive safe integer.`);
    }
  }

  async function read({ extractionPath } = {}) {
    if (typeof extractionPath !== "string" || !extractionPath.trim()) {
      throw new TypeError("An extracted repository directory path is required.");
    }

    const manifest = await manifestUtility.build({ extractionPath });
    const candidates = manifest.files.filter((entry) => !shouldSkipPath(entry.path));
    const included = [];
    const skipped = [];
    let readBytes = 0;
    let textCharacters = 0;
    let processedFiles = 0;

    for (const entry of candidates) {
      if (processedFiles >= limits.maxFiles) {
        skipped.push({ path: entry.path, reason: "file-count-limit" });
        continue;
      }
      if (entry.sizeBytes > limits.maxFileBytes) {
        skipped.push({ path: entry.path, reason: "file-size-limit" });
        continue;
      }
      if (readBytes + entry.sizeBytes > limits.maxTotalReadBytes) {
        skipped.push({ path: entry.path, reason: "total-read-size-limit" });
        continue;
      }

      processedFiles += 1;
      const absolutePath = path.resolve(manifest.rootPath, entry.path);
      const relative = path.relative(manifest.rootPath, absolutePath);
      if (relative.startsWith("..") || path.isAbsolute(relative)) {
        throw fail("A manifest entry resolved outside the extracted repository.", "REPOSITORY_CONTENT_PATH_UNSAFE");
      }
      const stat = await fileSystem.lstat(absolutePath);
      if (!stat.isFile() || stat.isSymbolicLink()) {
        skipped.push({ path: entry.path, reason: "not-a-regular-file" });
        continue;
      }

      const bytes = await fileSystem.readFile(absolutePath);
      readBytes += bytes.length;
      const detected = fileTypeUtility.detect({ fileName: entry.name, bytes });
      let content = "";
      let parser = detected.parser;

      try {
        if (detected.category === "source-code") {
          content = extractDeveloperSourceFile(bytes);
        } else if (detected.category === "structured-data") {
          const parsed = parseStructuredDataContent(bytes, detected.mimeType === "application/json");
          content = parsed.canonicalText;
        } else if (detected.category === "document") {
          const signature = inspectDocumentSignature({
            fileName: entry.name,
            mimeType: detected.mimeType,
            bytes,
          });
          const parsed = await extractDocumentText({ bytes, ...signature });
          content = parsed.text;
        } else if (detected.category === "spreadsheet") {
          const signature = inspectSpreadsheetSignature({ mimeType: detected.mimeType, bytes });
          if (!signature.isXlsx && !signature.isOds && !signature.isCsv) {
            skipped.push({ path: entry.path, reason: "spreadsheet-format-not-supported-by-existing-parser" });
            continue;
          }
          const parsed = await extractSpreadsheetContent({ bytes, ...signature });
          content = parsed.extractedText;
        } else if (detected.category === "text") {
          content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
          parser = "text-decoder";
        } else {
          skipped.push({ path: entry.path, reason: detected.category === "binary" ? "binary-or-unknown-format" : "non-text-content-not-included" });
          continue;
        }
      } catch (error) {
        skipped.push({
          path: entry.path,
          reason: "parser-error",
          code: typeof error?.code === "string" ? error.code : "REPOSITORY_CONTENT_PARSE_FAILED",
        });
        continue;
      }

      const remaining = limits.maxTotalTextCharacters - textCharacters;
      if (remaining <= 0) {
        skipped.push({ path: entry.path, reason: "total-text-limit" });
        continue;
      }
      const safeContent = trimText(content, Math.min(limits.maxFileTextCharacters, remaining));
      if (!safeContent) {
        skipped.push({ path: entry.path, reason: "empty-content" });
        continue;
      }
      textCharacters += safeContent.length;
      included.push(Object.freeze({
        path: entry.path,
        name: entry.name,
        category: detected.category,
        mimeType: detected.mimeType,
        parser,
        sizeBytes: bytes.length,
        text: safeContent,
        wasTruncated: safeContent.length < String(content ?? "").trim().length,
      }));
    }

    const fileTree = manifest.files
      .filter((entry) => !shouldSkipPath(entry.path))
      .map((entry) => entry.path);
    const sourceSections = included.map((file) => `\n\n===== FILE: ${file.path} [${file.category}] =====\n${file.text}`).join("");
    const projectText = (`PROJECT FILE TREE (visible files: ${fileTree.length})\n${fileTree.join("\n")}\n\nPROJECT CONTENT\n${sourceSections}`).slice(0, limits.maxTotalTextCharacters);

    return Object.freeze({
      rootPath: manifest.rootPath,
      summary: Object.freeze({
        discoveredFiles: manifest.summary.fileCount,
        eligibleFiles: candidates.length,
        includedFiles: included.length,
        skippedFiles: skipped.length,
        readBytes,
        textCharacters,
        wasTruncated: included.some((file) => file.wasTruncated) || skipped.some((item) => item.reason.includes("limit")),
      }),
      fileTree: Object.freeze(fileTree),
      files: Object.freeze(included),
      skipped: Object.freeze(skipped),
      text: projectText,
    });
  }

  return Object.freeze({ read, limits });
}
