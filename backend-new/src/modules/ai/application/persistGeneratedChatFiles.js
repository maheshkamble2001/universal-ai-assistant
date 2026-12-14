import { randomUUID } from "node:crypto";
import { createStorageFileReference } from "../../storage/application/storageFileReference.js";

const MAX_FILES = 20;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_TOTAL_BYTES = 40 * 1024 * 1024;

function safeFileName(value, index) {
  const name = String(value || `generated-file-${index + 1}`)
    .normalize("NFKC")
    .replace(/[\\/]/g, "_")
    .replace(/[\x00-\x1f\x7f]/g, "_")
    .replace(/[^a-zA-Z0-9._() -]/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 120);
  return name || `generated-file-${index + 1}`;
}

function decodeGeneratedFile(item, index) {
  if (!item || typeof item !== "object") throw new TypeError("Generated file entry must be an object.");
  const fileName = safeFileName(item.fileName || item.name, index);
  const mimeType = String(item.mimeType || item.contentType || "application/octet-stream").slice(0, 160);
  if (!/^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i.test(mimeType)) {
    throw new TypeError("Generated file MIME type is invalid.");
  }
  let bytes;
  if (Buffer.isBuffer(item.bytes) || item.bytes instanceof Uint8Array) {
    bytes = Buffer.from(item.bytes);
  } else if (typeof item.base64 === "string") {
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(item.base64)) throw new TypeError("Generated file base64 content is invalid.");
    bytes = Buffer.from(item.base64, "base64");
    if (bytes.toString("base64") !== item.base64) throw new TypeError("Generated file base64 content is not canonical.");
  } else if (typeof item.dataUrl === "string") {
    const match = item.dataUrl.match(/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match || match[1].toLowerCase() !== mimeType.toLowerCase()) throw new TypeError("Generated file data URL is invalid or its MIME type does not match.");
    bytes = Buffer.from(match[2], "base64");
    if (bytes.toString("base64") !== match[2]) throw new TypeError("Generated file data URL is not canonical.");
  } else {
    throw new TypeError("Generated files must provide bytes, base64, or a base64 data URL; remote URLs are not fetched.");
  }
  if (!bytes.length || bytes.length > MAX_FILE_BYTES) throw Object.assign(new Error("Generated file must be between 1 byte and 25 MB."), { code: "CHAT_GENERATED_FILE_SIZE_INVALID", statusCode: 413 });
  return { fileName, mimeType, bytes };
}

/**
 * Stores the standard Chat AI data.generatedFiles collection in the selected
 * provider. Remote URLs are deliberately not fetched from the backend.
 */
export async function persistGeneratedChatFiles({ responseData, providerManager, userId, now = new Date() } = {}) {
  const files = responseData?.generatedFiles;
  if (files === undefined) return [];
  if (!Array.isArray(files) || files.length > MAX_FILES) {
    throw Object.assign(new Error("AI generated files must be an array containing at most 20 files."), { code: "CHAT_GENERATED_FILES_INVALID", statusCode: 400 });
  }
  if (!files.length) return [];
  if (!providerManager || typeof providerManager.put !== "function" || typeof providerManager.getDefaultProviderId !== "function") {
    throw Object.assign(new Error("Storage provider is not configured for generated Chat files."), { code: "CHAT_STORAGE_PROVIDER_UNAVAILABLE", statusCode: 503 });
  }
  const numericUserId = Number(userId);
  if (!Number.isSafeInteger(numericUserId) || numericUserId < 1) throw new TypeError("An authenticated user id is required for generated file storage.");
  const providerId = typeof providerManager.resolveProviderId === "function"
    ? await providerManager.resolveProviderId({ category: "ai-generated" })
    : providerManager.getDefaultProviderId();
  if (!providerId) throw Object.assign(new Error("No default Storage provider is configured."), { code: "CHAT_STORAGE_PROVIDER_UNAVAILABLE", statusCode: 503 });
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  let totalBytes = 0;
  const storedFiles = [];
  const storedKeys = [];
  try {
  for (const [index, raw] of files.entries()) {
    const file = decodeGeneratedFile(raw, index);
    totalBytes += file.bytes.length;
    if (totalBytes > MAX_TOTAL_BYTES) throw Object.assign(new Error("Combined generated files exceed 40 MB."), { code: "CHAT_GENERATED_FILES_TOO_LARGE", statusCode: 413 });
    const key = `users/${numericUserId}/ai-generated/${year}/${month}/${randomUUID()}_${file.fileName}`;
    await providerManager.put({
      key,
      body: file.bytes,
      contentType: file.mimeType,
      metadata: { ownerUserId: String(userId), category: "ai-generated", originalFileName: file.fileName },
    }, providerId);
    storedKeys.push(key);
    storedFiles.push({
      id: createStorageFileReference(providerId, key),
      fileName: file.fileName,
      mimeType: file.mimeType,
      size: file.bytes.length,
      category: "ai-generated",
      provider: providerId,
    });
  }
  return storedFiles;
  } catch (error) {
    if (typeof providerManager.deleteFile === "function") {
      await Promise.allSettled(storedKeys.map((key) => providerManager.deleteFile({ key }, providerId)));
    }
    throw error;
  }
}
