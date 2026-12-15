import { secureApiRequest } from "../../../lib/secureTransport.js";

const CHUNK_SIZE = 1024 * 1024;
const MAX_FILE_SIZE = 40 * 1024 * 1024;

function attachmentBlob(item) {
  // Prefer the original file payload whenever available. textContent is often
  // extracted/decoded preview text (for example RTF), not the file to persist.
  if (typeof item.dataUrl !== "string" && typeof item.textContent === "string") {
    return new Blob([item.textContent], { type: item.mimeType || "text/plain;charset=utf-8" });
  }
  if (typeof item.dataUrl !== "string") throw new Error("Attachment content is unavailable for server storage.");
  const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(item.dataUrl);
  if (!match) throw new Error("Attachment data URL is invalid.");
  const mimeType = item.mimeType || match[1] || "application/octet-stream";
  if (match[2]) {
    const binary = atob(match[3]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new Blob([bytes], { type: mimeType });
  }
  return new Blob([decodeURIComponent(match[3])], { type: mimeType });
}

function categoryForDirectory(directory = "") {
  if (directory.startsWith("images/")) return "image";
  if (directory.startsWith("videos/")) return "video";
  if (directory.startsWith("audio/")) return "audio";
  if (directory.startsWith("voice/")) return "voice";
  if (directory === "documents/spreadsheets") return "spreadsheet";
  if (directory === "documents/presentations") return "presentation";
  if (directory === "archives") return "archive";
  if (directory === "developer-files") return "developer";
  return "document";
}

function encodeBase64(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(binary);
}

/**
 * Uploads Chat attachments through encrypted JSON requests. Each chunk is
 * independently encrypted by secureApiRequest; no multipart/plaintext upload.
 */
export async function uploadChatAttachmentsToServerStorage(attachments = [], { token, onProgress, signal } = {}) {
  const uploaded = [];
  let completedBytes = 0;
  const totalBytes = attachments.reduce((sum, item) => sum + attachmentBlob(item).size, 0);

  for (const item of attachments) {
    if (signal?.aborted) throw new DOMException("Upload cancelled.", "AbortError");
    const blob = attachmentBlob(item);
    if (!blob.size || blob.size > MAX_FILE_SIZE) throw new Error("Each server-stored Chat attachment must be between 1 byte and 40 MB.");
    const totalChunks = Math.ceil(blob.size / CHUNK_SIZE);
    const category = categoryForDirectory(item.storageDirectory);
    const initialized = await secureApiRequest("/storage/user/uploads/init", {
      method: "POST", token,
      body: {
        fileName: item.fileName, mimeType: blob.type || item.mimeType || "application/octet-stream",
        size: blob.size, totalChunks, category,
        ...(["spreadsheet", "document"].includes(category) && item.versionGroupId ? {
          versionGroupId: item.versionGroupId,
          versionNumber: item.versionNumber,
          parentStorageFileId: item.parentStorageFileId || null,
        } : {}),
      },
    });
    const uploadId = initialized?.data?.uploadId;
    if (!initialized?.success || !uploadId) throw new Error("Server Storage could not initialize the attachment upload.");

    try {
    for (let index = 0; index < totalChunks; index += 1) {
      if (signal?.aborted) throw new DOMException("Upload cancelled.", "AbortError");
      const chunk = new Uint8Array(await blob.slice(index * CHUNK_SIZE, Math.min((index + 1) * CHUNK_SIZE, blob.size)).arrayBuffer());
      let response = null;
      let lastChunkError = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          response = await secureApiRequest(`/storage/user/uploads/${uploadId}/chunks/${index}`, {
            method: "POST", token,
            body: { contentBase64: encodeBase64(chunk) },
            signal,
          });
          if (response?.success) break;
          throw new Error("Server Storage did not accept an attachment chunk.");
        } catch (chunkError) {
          lastChunkError = chunkError;
          if (attempt === 2 || chunkError?.status === 400 || chunkError?.status === 401 || chunkError?.status === 403 || chunkError?.status === 404 || chunkError?.status === 413) throw chunkError;
          await new Promise((resolve) => window.setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
      if (!response?.success) throw lastChunkError || new Error("Server Storage did not accept an attachment chunk.");
      completedBytes += chunk.length;
      onProgress?.({ completedBytes, totalBytes, fileName: item.fileName, chunkIndex: index + 1, totalChunks });
    }

    if (signal?.aborted) throw new DOMException("Upload cancelled.", "AbortError");
    const completed = await secureApiRequest(`/storage/user/uploads/${uploadId}/complete`, { method: "POST", token, body: {}, signal });
    if (!completed?.success || !completed?.data?.id) throw new Error("Server Storage could not complete the attachment upload.");
    uploaded.push({
      ...completed.data,
      provider: completed.data.provider || "server",
      inputField: item.inputField || null,
      inputIndex: Number.isSafeInteger(item.inputIndex) ? item.inputIndex : null,
      ...(["spreadsheet", "document"].includes(category) && item.versionGroupId ? {
        versionGroupId: item.versionGroupId,
        versionNumber: item.versionNumber,
        parentStorageFileId: item.parentStorageFileId || null,
      } : {}),
    });
    } catch (error) {
      if (signal?.aborted || error?.name === "AbortError") {
        try {
          await secureApiRequest(`/storage/user/uploads/${uploadId}/cancel`, {
            method: "POST", token, body: {},
          });
        } catch (cancelError) {
          console.warn("Unable to cancel the server storage upload session.", cancelError);
        }
        throw new DOMException("Upload cancelled.", "AbortError");
      }
      throw error;
    }
  }
  return uploaded;
}
