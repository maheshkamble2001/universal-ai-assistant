import test from "node:test";
import assert from "node:assert/strict";
import { resolveChatStorageAttachments } from "../../../../../src/modules/ai/application/resolveChatStorageAttachments.js";
import { createStorageFileReference } from "../../../../../src/modules/storage/application/storageFileReference.js";

const reference = (inputField = "images", inputIndex = 0, fileName = "photo.png") => ({
  id: createStorageFileReference("server-filesystem", "users/7/chat/photo.png"),
  inputField, inputIndex, fileName,
});

test("resolves authorized storage files into the matching request attachment slot", async () => {
  const requestBody = { images: [] };
  const records = [];
  const result = await resolveChatStorageAttachments({
    storageReferences: [reference()],
    actorUserId: 7,
    providerManager: { getFile: async ({ key }, providerId) => {
      assert.equal(key, "users/7/chat/photo.png");
      assert.equal(providerId, "server-filesystem");
      return { body: Buffer.from("image-bytes"), contentType: "image/png" };
    } },
    requestBody,
    activityService: { record: async (event) => records.push(event) },
    requestId: "request-1",
  });
  assert.equal(result.attachmentCount, 1);
  assert.equal(result.totalBytes, 11);
  assert.equal(requestBody.images[0].fileName, "photo.png");
  assert.equal(requestBody.images[0].dataUrl, "data:image/png;base64,aW1hZ2UtYnl0ZXM=");
  assert.equal(records[0].action, "ai.chat.storage_attachments.resolved");
  assert.equal(records[0].details.totalBytes, 11);
});

test("rejects invalid, cross-user and duplicate references before completing resolution", async () => {
  const providerManager = { getFile: async () => ({ body: Buffer.from("x") }) };
  await assert.rejects(
    resolveChatStorageAttachments({ storageReferences: [reference("images", 0)], actorUserId: 8, providerManager, requestBody: {} }),
    { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 },
  );
  await assert.rejects(
    resolveChatStorageAttachments({ storageReferences: [reference(), reference()], actorUserId: 7, providerManager, requestBody: {} }),
    { code: "CHAT_STORAGE_REFERENCE_DUPLICATE", statusCode: 400 },
  );
});

test("preserves storage validation errors for missing providers, empty files and inline conflicts", async () => {
  await assert.rejects(
    resolveChatStorageAttachments({ storageReferences: [reference()], actorUserId: 7, requestBody: {} }),
    { code: "CHAT_STORAGE_UNAVAILABLE", statusCode: 503 },
  );
  await assert.rejects(
    resolveChatStorageAttachments({ storageReferences: [reference()], actorUserId: 7, providerManager: { getFile: async () => ({ body: Buffer.alloc(0) }) }, requestBody: {} }),
    { code: "CHAT_STORAGE_FILE_NOT_FOUND", statusCode: 404 },
  );
  await assert.rejects(
    resolveChatStorageAttachments({ storageReferences: [reference("audio", null, "voice.mp3")], actorUserId: 7, providerManager: { getFile: async () => ({ body: Buffer.from("x") }) }, requestBody: { audio: { fileName: "inline.mp3" } } }),
    { code: "CHAT_STORAGE_REFERENCE_CONFLICT", statusCode: 400 },
  );
});

test("rejects storage payloads above the combined 40 MB limit", async () => {
  await assert.rejects(
    resolveChatStorageAttachments({
      storageReferences: [reference()],
      actorUserId: 7,
      providerManager: { getFile: async () => ({ body: Buffer.alloc(40 * 1024 * 1024 + 1) }) },
      requestBody: {},
    }),
    { code: "CHAT_STORAGE_ATTACHMENTS_TOO_LARGE", statusCode: 413 },
  );
});

test("does not fail attachment resolution when audit recording is unavailable", async () => {
  const requestBody = {};
  const result = await resolveChatStorageAttachments({
    storageReferences: [{ ...reference("audio", null, "voice.mp3"), inputField: "audio" }],
    actorUserId: 7,
    providerManager: { getFile: async () => ({ body: Buffer.from("audio") }) },
    requestBody,
    activityService: { record: async () => { throw new Error("audit unavailable"); } },
  });
  assert.equal(result.attachmentCount, 1);
  assert.equal(requestBody.audio.fileName, "voice.mp3");
});
