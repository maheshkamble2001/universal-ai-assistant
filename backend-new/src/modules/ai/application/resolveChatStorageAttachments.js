import { mimeFor } from "../../storage/infrastructure/createServerStorageService.js";
import { parseChatStorageAttachmentReference } from "../infrastructure/chat-parsers/chatStorageAttachmentReferenceParser.js";

export async function resolveChatStorageAttachments({
  storageReferences,
  actorUserId,
  providerManager,
  requestBody,
  activityService = null,
  requestId = null,
} = {}) {
  if (storageReferences === undefined) return { attachmentCount: 0, totalBytes: 0 };
  if (!Array.isArray(storageReferences) || storageReferences.length < 1 || storageReferences.length > 100) {
    throw Object.assign(new Error("Storage attachment references are invalid."), {
      code: "CHAT_STORAGE_REFERENCES_INVALID",
      statusCode: 400,
    });
  }
  if (!providerManager || typeof providerManager.getFile !== "function" ||
      !Number.isSafeInteger(Number(actorUserId)) || Number(actorUserId) < 1) {
    throw Object.assign(new Error("Authenticated Storage providers are not configured for Chat AI."), {
      code: "CHAT_STORAGE_UNAVAILABLE",
      statusCode: 503,
    });
  }

  const seen = new Set();
  let totalBytes = 0;
  for (const reference of storageReferences) {
    const { field, fileName, index, storageReference } =
      parseChatStorageAttachmentReference(reference, actorUserId, seen);
    if (!storageReference) {
      throw Object.assign(new Error("A Chat attachment reference is invalid or does not belong to this user."), {
        code: "CHAT_STORAGE_REFERENCE_INVALID",
        statusCode: 400,
      });
    }
    const storedFile = await providerManager.getFile({ key: storageReference.key }, storageReference.providerId);
    const bytes = Buffer.isBuffer(storedFile?.body) ? storedFile.body : Buffer.from(storedFile?.body || []);
    if (!bytes.length) {
      throw Object.assign(new Error("A referenced file was not found in your Storage provider."), {
        code: "CHAT_STORAGE_FILE_NOT_FOUND",
        statusCode: 404,
      });
    }
    totalBytes += bytes.length;
    if (totalBytes > 40 * 1024 * 1024) {
      throw Object.assign(new Error("Combined Chat storage attachments exceed 40 MB."), {
        code: "CHAT_STORAGE_ATTACHMENTS_TOO_LARGE",
        statusCode: 413,
      });
    }
    // Audio attachments must retain audio MIME types even when a storage adapter
    // omits contentType or reports WebM/MP4 using its generic video MIME type.
    const inferredMimeType = mimeFor(fileName, field === "audio" ? "audio" : null);
    const storedMimeType = typeof storedFile?.contentType === "string" ? storedFile.contentType : null;
    const isAudioContainer = field === "audio" && /\\.(?:webm|mp4)$/i.test(fileName);
    const mimeType = isAudioContainer ? inferredMimeType : storedMimeType || inferredMimeType;
    const attachment = { fileName, dataUrl: "data:" + mimeType + ";base64," + bytes.toString("base64") };
    if (index !== null) {
      const values = Array.isArray(requestBody[field]) ? [...requestBody[field]] : [];
      values[index] = attachment;
      requestBody[field] = values;
    } else {
      if (requestBody[field] !== undefined && requestBody[field] !== null) {
        throw Object.assign(new Error("The request contains both inline and Storage references for the same attachment."), {
          code: "CHAT_STORAGE_REFERENCE_CONFLICT",
          statusCode: 400,
        });
      }
      requestBody[field] = attachment;
    }
  }

  try {
    await activityService?.record?.({
      actorUserId, actorType: "USER", module: "AI",
      action: "ai.chat.storage_attachments.resolved", entityType: "chat_request",
      outcome: "SUCCESS", requestId,
      details: { attachmentCount: storageReferences.length, totalBytes },
    });
  } catch { /* storage attachment audit must not interrupt Chat AI */ }

  return { attachmentCount: storageReferences.length, totalBytes };
}
