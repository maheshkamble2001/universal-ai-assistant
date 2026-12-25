import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { createUserStorageRouter } from "./createUserStorageRouter.js";
import { createStorageFileReference } from "../application/storageFileReference.js";

function createMemoryProviderManager() {
  const objects = new Map();
  const provider = {
    id: "supabase-storage",
    put: async ({ key, body, contentType }) => {
      const bytes = Buffer.from(body);
      objects.set(key, { body: bytes, contentType, size: bytes.length });
      return { key, size: bytes.length, contentType };
    },
    get: async ({ key }) => {
      const item = objects.get(key);
      if (!item) throw Object.assign(new Error("Not found"), { code: "STORAGE_FILE_NOT_FOUND", statusCode: 404 });
      return item;
    },
    list: async ({ prefix }) => [...objects.entries()]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, value]) => ({ key, size: value.size, modifiedAt: null })),
    delete: async ({ key }) => objects.delete(key),
    health: async () => ({ available: true }),
  };
  return {
    getDefaultProviderId: () => provider.id,
    put: (input, id) => provider.put(input, id),
    get: (id) => id === provider.id ? provider : null,
    list: () => [{ id: provider.id, type: "cloud", capabilities: ["store", "fetch", "list", "delete"] }],
    put: (input, id) => provider.put(input, id),
    getFile: (input, id) => provider.get(input, id),
    listFiles: (input, id) => provider.list(input, id),
  };
}

test("provider-backed Chat uploads can be browsed and fetched only by their owner", async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-provider-user-storage-"));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));
  const app = express();
  app.use(express.json({ limit: "3mb" }));
  app.use("/api/storage/user", createUserStorageRouter({
    tempRoot,
    providerManager: createMemoryProviderManager(),
    authenticate: (req, _res, next) => {
      req.auth = { userId: Number(req.headers["x-user-id"]) };
      next();
    },
  }));

  const originalBytes = Buffer.from("original spreadsheet bytes");
  const original = await request(app).post("/api/storage/user/files")
    .set("x-user-id", "17")
    .send({ fileName: "budget.ods", mimeType: "application/vnd.oasis.opendocument.spreadsheet", category: "spreadsheet", contentBase64: originalBytes.toString("base64") });
  assert.equal(original.status, 201);

  const bytes = Buffer.from("provider-backed attachment");
  const init = await request(app).post("/api/storage/user/uploads/init")
    .set("x-user-id", "17")
    .send({ fileName: "budget-edited.ods", mimeType: "application/vnd.oasis.opendocument.spreadsheet", size: bytes.length, totalChunks: 1, category: "spreadsheet", versionGroupId: "7b7e5b7a-0b2a-4e5e-9e9d-0d2d8d7f0a11", versionNumber: 2, parentStorageFileId: original.body.data.id });
  assert.equal(init.status, 201);
  assert.equal(init.body.data.provider, "supabase-storage");

  const chunk = await request(app).post(`/api/storage/user/uploads/${init.body.data.uploadId}/chunks/0`)
    .set("x-user-id", "17")
    .send({ contentBase64: bytes.toString("base64") });
  assert.equal(chunk.status, 200);

  const completed = await request(app).post(`/api/storage/user/uploads/${init.body.data.uploadId}/complete`)
    .set("x-user-id", "17")
    .send({});
  assert.equal(completed.status, 201);
  assert.equal(completed.body.data.provider, "supabase-storage");
  assert.match(completed.body.data.id, /^sp1_/);
  assert.equal(completed.body.data.versionGroupId, "7b7e5b7a-0b2a-4e5e-9e9d-0d2d8d7f0a11");
  assert.equal(completed.body.data.versionNumber, 2);
  assert.equal(completed.body.data.parentStorageFileId, original.body.data.id);

  const browse = await request(app).get("/api/storage/user/browse").set("x-user-id", "17");
  assert.equal(browse.status, 200);
  assert.equal(browse.body.items.length, 2);
  assert.equal(browse.body.items[0].provider, "supabase-storage");
  assert.equal(browse.body.items.some((item) => item.name === "budget-edited.ods"), true);
  const editedBrowseItem = browse.body.items.find((item) => item.id === completed.body.data.id);
  assert.equal(editedBrowseItem.versionGroupId, "7b7e5b7a-0b2a-4e5e-9e9d-0d2d8d7f0a11");
  assert.equal(editedBrowseItem.versionNumber, 2);
  assert.equal(editedBrowseItem.parentStorageFileId, original.body.data.id);

  const history = await request(app)
    .get("/api/storage/user/versions/7b7e5b7a-0b2a-4e5e-9e9d-0d2d8d7f0a11")
    .set("x-user-id", "17");
  assert.equal(history.status, 200);
  assert.equal(history.body.data.versions.length, 2);
  assert.deepEqual(history.body.data.versions.map((item) => item.versionNumber), [1, 2]);
  assert.equal(history.body.data.versions[0].id, original.body.data.id);
  assert.equal(history.body.data.versions[1].id, completed.body.data.id);

  const historyFromOriginal = await request(app)
    .get(`/api/storage/user/files/${encodeURIComponent(original.body.data.id)}/versions`)
    .set("x-user-id", "17");
  assert.equal(historyFromOriginal.status, 200);
  assert.equal(historyFromOriginal.body.data.versionGroupId, "7b7e5b7a-0b2a-4e5e-9e9d-0d2d8d7f0a11");
  assert.deepEqual(historyFromOriginal.body.data.versions.map((item) => item.versionNumber), [1, 2]);

  const firstVersionBytes = Buffer.from("tracked first spreadsheet version");
  const firstVersionGroupId = "2c8b0c31-36c8-4c41-8f53-48a80e6a2d91";
  const firstVersionInit = await request(app).post("/api/storage/user/uploads/init")
    .set("x-user-id", "17")
    .send({ fileName: "tracked.ods", mimeType: "application/vnd.oasis.opendocument.spreadsheet", size: firstVersionBytes.length, totalChunks: 1, category: "spreadsheet", versionGroupId: firstVersionGroupId, versionNumber: 1, parentStorageFileId: null });
  assert.equal(firstVersionInit.status, 201);
  const firstVersionChunk = await request(app).post(`/api/storage/user/uploads/${firstVersionInit.body.data.uploadId}/chunks/0`)
    .set("x-user-id", "17")
    .send({ contentBase64: firstVersionBytes.toString("base64") });
  assert.equal(firstVersionChunk.status, 200);
  const firstVersionComplete = await request(app).post(`/api/storage/user/uploads/${firstVersionInit.body.data.uploadId}/complete`)
    .set("x-user-id", "17")
    .send({});
  assert.equal(firstVersionComplete.status, 201);
  const firstVersionHistory = await request(app)
    .get(`/api/storage/user/versions/${firstVersionGroupId}`)
    .set("x-user-id", "17");
  assert.equal(firstVersionHistory.status, 200);
  assert.equal(firstVersionHistory.body.data.versions.length, 1);
  assert.equal(firstVersionHistory.body.data.versions[0].versionNumber, 1);
  assert.equal(firstVersionHistory.body.data.versions[0].id, firstVersionComplete.body.data.id);

  const documentGroupId = "c3e9ad25-8a4f-47a4-bfa9-4e4e62cbd9aa";
  const documentV1Bytes = Buffer.from("{\\rtf1\\ansi original}");
  const documentV1Init = await request(app).post("/api/storage/user/uploads/init")
    .set("x-user-id", "17")
    .send({ fileName: "notes.rtf", mimeType: "application/rtf", size: documentV1Bytes.length, totalChunks: 1, category: "document", versionGroupId: documentGroupId, versionNumber: 1, parentStorageFileId: null });
  assert.equal(documentV1Init.status, 201);
  const documentV1Chunk = await request(app).post("/api/storage/user/uploads/" + documentV1Init.body.data.uploadId + "/chunks/0")
    .set("x-user-id", "17").send({ contentBase64: documentV1Bytes.toString("base64") });
  assert.equal(documentV1Chunk.status, 200);
  const documentV1 = await request(app).post("/api/storage/user/uploads/" + documentV1Init.body.data.uploadId + "/complete")
    .set("x-user-id", "17").send({});
  assert.equal(documentV1.status, 201);

  const documentV2Bytes = Buffer.from("{\\rtf1\\ansi edited}");
  const documentV2Init = await request(app).post("/api/storage/user/uploads/init")
    .set("x-user-id", "17")
    .send({ fileName: "notes-edited.rtf", mimeType: "application/rtf", size: documentV2Bytes.length, totalChunks: 1, category: "document", versionGroupId: documentGroupId, versionNumber: 2, parentStorageFileId: documentV1.body.data.id });
  assert.equal(documentV2Init.status, 201);
  const documentV2Chunk = await request(app).post("/api/storage/user/uploads/" + documentV2Init.body.data.uploadId + "/chunks/0")
    .set("x-user-id", "17").send({ contentBase64: documentV2Bytes.toString("base64") });
  assert.equal(documentV2Chunk.status, 200);
  const documentV2 = await request(app).post("/api/storage/user/uploads/" + documentV2Init.body.data.uploadId + "/complete")
    .set("x-user-id", "17").send({});
  assert.equal(documentV2.status, 201);

  const documentHistory = await request(app)
    .get("/api/storage/user/files/" + encodeURIComponent(documentV1.body.data.id) + "/versions")
    .set("x-user-id", "17");
  assert.equal(documentHistory.status, 200);
  assert.equal(documentHistory.body.data.category, "document");
  assert.deepEqual(documentHistory.body.data.versions.map((item) => item.versionNumber), [1, 2]);
  assert.equal(documentHistory.body.data.versions[0].id, documentV1.body.data.id);
  assert.equal(documentHistory.body.data.versions[1].id, documentV2.body.data.id);

  const documentGroupHistory = await request(app)
    .get("/api/storage/user/versions/" + documentGroupId + "?category=document")
    .set("x-user-id", "17");
  assert.equal(documentGroupHistory.status, 200);
  assert.deepEqual(documentGroupHistory.body.data.versions.map((item) => item.versionNumber), [1, 2]);
  const otherHistory = await request(app)
    .get("/api/storage/user/versions/7b7e5b7a-0b2a-4e5e-9e9d-0d2d8d7f0a11")
    .set("x-user-id", "18");
  assert.equal(otherHistory.status, 200);
  assert.equal(otherHistory.body.data.versions.length, 0);

  const ownFetch = await request(app).get(`/api/storage/user/files/${completed.body.data.id}/content`).set("x-user-id", "17");
  assert.equal(ownFetch.status, 200);
  assert.equal(ownFetch.text, "provider-backed attachment");

  const otherFetch = await request(app).get(`/api/storage/user/files/${completed.body.data.id}/content`).set("x-user-id", "18");
  assert.equal(otherFetch.status, 404);
  const otherBrowse = await request(app).get("/api/storage/user/browse").set("x-user-id", "18");
  assert.equal(otherBrowse.status, 200);
  assert.equal(otherBrowse.body.items.length, 0);
});


test("AI-generated files can be fetched through owner-scoped user storage", async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-ai-generated-storage-"));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));
  const providerManager = createMemoryProviderManager();
  const key = "users/17/ai-generated/2026/12/generated-answer.txt";
  const bytes = Buffer.from("Persisted AI answer");
  await providerManager.put({ key, body: bytes, contentType: "text/plain", metadata: { ownerUserId: "17", category: "ai-generated" } }, "supabase-storage");
  const fileId = createStorageFileReference("supabase-storage", key);
  const app = express();
  app.use("/api/storage/user", createUserStorageRouter({
    tempRoot,
    providerManager,
    authenticate: (req, _res, next) => {
      req.auth = { userId: Number(req.headers["x-user-id"]) };
      next();
    },
  }));

  const ownFetch = await request(app).get(`/api/storage/user/files/${encodeURIComponent(fileId)}/content`).set("x-user-id", "17");
  assert.equal(ownFetch.status, 200);
  assert.equal(ownFetch.text, "Persisted AI answer");
  assert.match(ownFetch.headers["content-type"], /text\/plain/);

  const otherFetch = await request(app).get(`/api/storage/user/files/${encodeURIComponent(fileId)}/content`).set("x-user-id", "18");
  assert.equal(otherFetch.status, 404);
});

test("provider-backed audio uploads are browsable and retain audio MIME types", async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-provider-audio-storage-"));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));
  const app = express();
  app.use(express.json({ limit: "3mb" }));
  app.use("/api/storage/user", createUserStorageRouter({
    tempRoot,
    providerManager: createMemoryProviderManager(),
    authenticate: (req, _res, next) => {
      req.auth = { userId: Number(req.headers["x-user-id"]) };
      next();
    },
  }));

  const audioBytes = Buffer.from("recorded audio bytes");
  const init = await request(app).post("/api/storage/user/uploads/init")
    .set("x-user-id", "29")
    .send({
      fileName: "voice-recording.webm",
      mimeType: "audio/webm;codecs=opus",
      size: audioBytes.length,
      totalChunks: 1,
      category: "audio",
    });
  assert.equal(init.status, 201);

  const chunk = await request(app)
    .post(`/api/storage/user/uploads/${init.body.data.uploadId}/chunks/0`)
    .set("x-user-id", "29")
    .send({ contentBase64: audioBytes.toString("base64") });
  assert.equal(chunk.status, 200);

  const completed = await request(app)
    .post(`/api/storage/user/uploads/${init.body.data.uploadId}/complete`)
    .set("x-user-id", "29")
    .send({});
  assert.equal(completed.status, 201);
  assert.equal(completed.body.data.category, "audio");
  assert.equal(completed.body.data.mimeType, "audio/webm;codecs=opus");

  const browse = await request(app)
    .get("/api/storage/user/browse?category=audio")
    .set("x-user-id", "29");
  assert.equal(browse.status, 200);
  assert.equal(browse.body.items.length, 1);
  assert.equal(browse.body.items[0].name, "voice-recording.webm");
  assert.equal(browse.body.items[0].category, "audio");
  assert.equal(browse.body.items[0].mimeType, "audio/webm");

  const content = await request(app)
    .get(`/api/storage/user/files/${encodeURIComponent(completed.body.data.id)}/content`)
    .set("x-user-id", "29");
  assert.equal(content.status, 200);
  assert.match(content.headers["content-type"], /^audio\/webm/);
  assert.deepEqual(content.body, audioBytes);
});

