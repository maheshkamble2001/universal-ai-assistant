import test from "node:test";
import assert from "node:assert/strict";
import { parseChatStorageAttachmentReference } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/chatStorageAttachmentReferenceParser.js";
import { createStorageFileReference } from "../../../../../../src/modules/storage/application/storageFileReference.js";

const fileId = createStorageFileReference("supabase-storage", "users/42/images/original/pixel.png");

test("parses an authorized array attachment reference", () => {
  const parsed = parseChatStorageAttachmentReference({
    id: fileId,
    fileName: "pixel.png",
    inputField: "images",
    inputIndex: 0,
  }, 42);
  assert.deepEqual(parsed, {
    field: "images",
    fileName: "pixel.png",
    index: 0,
    storageReference: { providerId: "supabase-storage", key: "users/42/images/original/pixel.png" },
  });
});

test("preserves default filename and validates array indexes", () => {
  const parsed = parseChatStorageAttachmentReference({ id: fileId, inputField: "documents", inputIndex: "2" }, 42);
  assert.equal(parsed.fileName, "attachment");
  assert.equal(parsed.index, 2);
  assert.throws(
    () => parseChatStorageAttachmentReference({ id: fileId, inputField: "documents", inputIndex: 100 }, 42),
    { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400, message: "A Chat attachment index is invalid." },
  );
});

test("rejects unsupported fields, single-file indexes and references owned by another user", () => {
  assert.throws(
    () => parseChatStorageAttachmentReference({ id: fileId, inputField: "unknown", inputIndex: 0 }, 42),
    { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 },
  );
  assert.throws(
    () => parseChatStorageAttachmentReference({ id: fileId, inputField: "audio", inputIndex: 0 }, 42),
    { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400, message: "A single-file attachment must not include an array index." },
  );
  assert.throws(
    () => parseChatStorageAttachmentReference({ id: fileId, inputField: "images", inputIndex: 0 }, 7),
    { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 },
  );
});

test("rejects duplicate references to the same input slot", () => {
  const seen = new Set();
  parseChatStorageAttachmentReference({ id: fileId, inputField: "images", inputIndex: 0 }, 42, seen);
  assert.throws(
    () => parseChatStorageAttachmentReference({ id: fileId, inputField: "images", inputIndex: 0 }, 42, seen),
    { code: "CHAT_STORAGE_REFERENCE_DUPLICATE", statusCode: 400 },
  );
});
