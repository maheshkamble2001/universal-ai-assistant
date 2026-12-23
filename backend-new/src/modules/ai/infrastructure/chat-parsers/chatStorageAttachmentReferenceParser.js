import { parseStorageFileReference } from "../../../storage/application/storageFileReference.js";

const ARRAY_FIELDS = new Set(["images", "documents", "htmlDocuments", "spreadsheets", "structuredData", "developerProjects", "developerFiles"]);
const SINGLE_FIELDS = new Set(["ebook", "mhtml", "email", "outlookMsg", "pst", "mbox", "presentation", "audio", "video"]);

export function parseChatStorageAttachmentReference(reference, actorUserId, seen = new Set()) {
  const field = String(reference?.inputField || "");
  const fileId = String(reference?.id || "");
  const fileName = String(reference?.fileName || "attachment").slice(0, 180);

  if ((!ARRAY_FIELDS.has(field) && !SINGLE_FIELDS.has(field)) || !parseStorageFileReference(fileId, actorUserId)) {
    throw Object.assign(new Error("A Chat attachment reference is invalid."), { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 });
  }

  const index = reference?.inputIndex === null || reference?.inputIndex === undefined ? null : Number(reference.inputIndex);
  if (ARRAY_FIELDS.has(field) && (!Number.isSafeInteger(index) || index < 0 || index > 99)) {
    throw Object.assign(new Error("A Chat attachment index is invalid."), { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 });
  }
  if (SINGLE_FIELDS.has(field) && index !== null) {
    throw Object.assign(new Error("A single-file attachment must not include an array index."), { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 });
  }

  const uniqueKey = field + ":" + (index === null ? "single" : index);
  if (seen.has(uniqueKey)) {
    throw Object.assign(new Error("Duplicate Chat attachment references were received."), { code: "CHAT_STORAGE_REFERENCE_DUPLICATE", statusCode: 400 });
  }
  seen.add(uniqueKey);

  const storageReference = parseStorageFileReference(fileId, actorUserId);
  if (!storageReference) {
    throw Object.assign(new Error("A Chat attachment reference is invalid or does not belong to this user."), { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 });
  }

  return { field, fileName, index, storageReference };
}
