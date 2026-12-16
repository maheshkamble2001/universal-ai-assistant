import test from "node:test";
import assert from "node:assert/strict";
import { createStorageFileReference } from "../../../../src/modules/storage/application/storageFileReference.js";
import { createKnowledgeSourceTaskResourceAdapter } from "../../../../src/modules/task-collections/application/createKnowledgeSourceTaskResourceAdapter.js";

function setup({ ownerId = 42, body = "Knowledge content", contentType = "text/plain" } = {}) {
  const calls = [];
  const fileId = createStorageFileReference("server-filesystem", `users/${ownerId}/knowledge/readme.txt`);
  const storageProviderManager = {
    async getFile(input, providerId) {
      calls.push({ input, providerId });
      return { body: Buffer.from(body), contentType };
    },
  };
  return { adapter: createKnowledgeSourceTaskResourceAdapter({ storageProviderManager }), fileId, calls };
}

test("reads a text file from the authenticated user's storage reference", async () => {
  const { adapter, fileId, calls } = setup();
  const result = await adapter.execute({ operation: "READ_TEXT_DOCUMENT", input: { fileId }, context: { ownerUserId: 42 } });
  assert.equal(result.text, "Knowledge content");
  assert.equal(result.contentType, "text/plain");
  assert.equal(result.fileName, "readme.txt");
  assert.deepEqual(calls, [{ input: { key: "users/42/knowledge/readme.txt" }, providerId: "server-filesystem" }]);
});

test("rejects missing owner context and references owned by another user", async () => {
  const { adapter, fileId } = setup();
  await assert.rejects(adapter.execute({ operation: "READ_TEXT_DOCUMENT", input: { fileId } }), error => error.code === "KNOWLEDGE_SOURCE_OWNER_REQUIRED");
  await assert.rejects(adapter.execute({ operation: "READ_TEXT_DOCUMENT", input: { fileId }, context: { ownerUserId: 7 } }), error => error.code === "KNOWLEDGE_SOURCE_FILE_FORBIDDEN");
});

test("rejects unsupported operations, binary content, oversized files and invalid limits", async () => {
  const binary = setup({ contentType: "application/pdf" });
  await assert.rejects(binary.adapter.execute({ operation: "READ_PDF", input: { fileId: binary.fileId }, context: { ownerUserId: 42 } }), error => error.code === "KNOWLEDGE_SOURCE_OPERATION_NOT_ALLOWED");
  await assert.rejects(binary.adapter.execute({ operation: "READ_TEXT_DOCUMENT", input: { fileId: binary.fileId }, context: { ownerUserId: 42 } }), error => error.code === "KNOWLEDGE_SOURCE_CONTENT_TYPE_UNSUPPORTED");
  const large = setup({ body: "x".repeat(64_001) });
  await assert.rejects(large.adapter.execute({ operation: "READ_TEXT_DOCUMENT", input: { fileId: large.fileId }, context: { ownerUserId: 42 } }), error => error.code === "KNOWLEDGE_SOURCE_FILE_TOO_LARGE");
  const { adapter, fileId } = setup();
  await assert.rejects(adapter.execute({ operation: "READ_TEXT_DOCUMENT", input: { fileId, maxCharacters: 90_000 }, context: { ownerUserId: 42 } }), error => error.code === "KNOWLEDGE_SOURCE_INVALID_INPUT");
});

test("limits returned text and reports truncation", async () => {
  const { adapter, fileId } = setup({ body: "a".repeat(100) });
  const result = await adapter.execute({ operation: "READ_TEXT_DOCUMENT", input: { fileId, maxCharacters: 10 }, context: { ownerUserId: 42 } });
  assert.equal(result.text, "a".repeat(10));
  assert.equal(result.truncated, true);
});
