import { Router } from "express";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mimeFor } from "../infrastructure/createServerStorageService.js";
import { createStorageFileReference, parseStorageFileReference } from "../application/storageFileReference.js";

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const MAX_CHUNKED_FILE_BYTES = 40 * 1024 * 1024;
const CHUNK_SIZE = 1024 * 1024;
const CATEGORY_DIRECTORIES = Object.freeze({
  image: "images/original",
  video: "videos/original",
  audio: "audio/original",
  voice: "voice/original",
  document: "documents/text",
  spreadsheet: "documents/spreadsheets",
  presentation: "documents/presentations",
  developer: "developer-files",
  archive: "archives",
});

function safeFileName(value) {
  const name = path.basename(String(value || "attachment").replace(/\\/g, "/"))
    .replace(/[\x00-\x1f\x7f]/g, "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 160);
  return name || "attachment";
}

function decodeBase64(value, maxBytes = MAX_FILE_BYTES) {
  if (typeof value !== "string" || !value || value.length > Math.ceil(maxBytes * 4 / 3) + 8) return null;
  const normalized = value.replace(/^data:[^,]*;base64,/i, "");
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(normalized)) return null;
  const buffer = Buffer.from(normalized, "base64");
  if (!buffer.length || buffer.length > maxBytes || buffer.toString("base64") !== normalized) return null;
  return buffer;
}

function categoryForKey(key) {
  const parts = key.split("/");
  if (parts[2] === "images") return "image";
  if (parts[2] === "videos") return "video";
  if (parts[2] === "audio" || parts[2] === "voice") return "audio";
  if (parts[2] === "documents" && parts[3] === "spreadsheets") return "spreadsheet";
  if (parts[2] === "documents" && parts[3] === "presentations") return "presentation";
  if (parts[2] === "documents") return "document";
  if (parts[2] === "developer-files") return "developer";
  if (parts[2] === "archives") return "archive";
  if (parts[2] === "ai-generated") return "ai-generated";
  return "other";
}

function displayNameFromKey(key) {
  return safeFileName(key.split("/").pop().replace(/^[0-9a-f-]{36}_/i, ""));
}

function toBuffer(value) {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (typeof value === "string") return Buffer.from(value);
  throw Object.assign(new Error("Storage provider returned an unsupported file body."), { code: "STORAGE_BODY_INVALID" });
}

export function createUserStorageRouter({
  authenticate,
  providerManager,
  tempRoot = path.join(os.tmpdir(), "universal-ai-assistant-storage"),
  logger,
} = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Storage authentication middleware is required.");
  if (!providerManager || typeof providerManager.put !== "function" ||
      typeof providerManager.getFile !== "function" || typeof providerManager.listFiles !== "function" || typeof providerManager.list !== "function" || typeof providerManager.get !== "function" || typeof providerManager.getDefaultProviderId !== "function") {
    throw new TypeError("A configured storage provider manager is required.");
  }
  const router = Router();
  router.use(authenticate);

  async function getUserContext(req) {
    const userId = Number(req.auth?.userId);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw Object.assign(new Error("Authenticated user identity is required."), { statusCode: 401, code: "STORAGE_USER_REQUIRED" });
    }
    const userTempRoot = path.join(path.resolve(tempRoot), "users", String(userId));
    await fs.mkdir(path.join(userTempRoot, "temporary", "uploads"), { recursive: true, mode: 0o700 });
    return { userId, userTempRoot };
  }

  function selectedProviderId() {
    const id = providerManager.getDefaultProviderId();
    if (!id) throw Object.assign(new Error("No default storage provider is configured."), { code: "STORAGE_PROVIDER_UNAVAILABLE", statusCode: 503 });
    providerManager.get(id);
    return id;
  }

  async function resolveStoredFile(userId, fileId) {
    const ref = parseStorageFileReference(fileId, userId);
    if (!ref) return null;
    const stored = await providerManager.getFile({ key: ref.key }, ref.providerId);
    const body = toBuffer(stored.body);
    const name = displayNameFromKey(ref.key);
    return {
      id: fileId,
      name,
      category: categoryForKey(ref.key),
      mimeType: stored.contentType || mimeFor(name),
      size: body.length,
      body,
      etag: stored.etag || null,
      provider: ref.providerId,
    };
  }

  function versionMetadataFromKey(key) {
    const match = /\/versions\/([0-9a-f-]{36})\/v([1-9][0-9]{0,3})\/(p[A-Za-z0-9_-]*)\//i.exec(key);
    if (!match) return null;
    let parentStorageFileId = null;
    try { parentStorageFileId = Buffer.from(match[3].slice(1), "base64url").toString("utf8") || null; } catch {}
    return { versionGroupId: match[1], versionNumber: Number(match[2]), parentStorageFileId };
  }

  async function listUserFiles(userId, { query = "", category = "all", page = 1, limit = 50, versionGroupId = null } = {}) {
    const prefix = `users/${userId}/`;
    const providers = providerManager.list();
    if (!providers.length) selectedProviderId();
    const providerResults = await Promise.allSettled(providers.map(async (provider) => {
      const result = await providerManager.listFiles({ prefix, limit: 1000 }, provider.id);
      return { providerId: provider.id, rawItems: Array.isArray(result) ? result : (Array.isArray(result?.items) ? result.items : []) };
    }));
    const normalizedQuery = String(query || "").trim().toLocaleLowerCase();
    const items = [];
    for (const result of providerResults) {
      if (result.status !== "fulfilled") {
        logger?.warn?.("storage.provider.list_failed", { code: result.reason?.code || "STORAGE_PROVIDER_LIST_FAILED" });
        continue;
      }
      const { providerId, rawItems } = result.value;
      for (const item of rawItems) {
        if (typeof item.key !== "string" || !item.key.startsWith(prefix) ||
            item.key.includes("/temporary/") || item.key.includes("/metadata/")) continue;
        const name = displayNameFromKey(item.key);
        const relativePath = item.key.slice(prefix.length);
        const fileCategory = categoryForKey(item.key);
        const versionMetadata = versionMetadataFromKey(item.key);
        const entry = {
          id: createStorageFileReference(providerId, item.key),
          name,
          relativePath,
          category: fileCategory,
          mimeType: fileCategory === "audio" && path.extname(name).toLowerCase() === ".webm" ? "audio/webm" : mimeFor(name),
          size: Number(item.size) || 0,
          modifiedAt: item.modifiedAt || null,
          provider: providerId,
          ...(versionMetadata || {}),
        };
        if ((category === "all" || entry.category === category) &&
            (!versionGroupId || entry.versionGroupId === versionGroupId) &&
            (!normalizedQuery || entry.name.toLocaleLowerCase().includes(normalizedQuery) || entry.relativePath.toLocaleLowerCase().includes(normalizedQuery))) {
          items.push(entry);
        }
      }
    }
    if (!items.length && providerResults.every((result) => result.status === "rejected")) {
      throw Object.assign(new Error("Configured Storage providers could not be listed."), { code: "STORAGE_PROVIDER_LIST_FAILED", statusCode: 503 });
    }
    const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
    const safeLimit = Math.min(200, Math.max(1, Number.parseInt(limit, 10) || 50));
    const start = (safePage - 1) * safeLimit;
    return {
      items: items.slice(start, start + safeLimit),
      pagination: { page: safePage, limit: safeLimit, total: items.length, hasMore: start + safeLimit < items.length },
    };
  }

  async function storeUserFile(userId, { category, fileName, mimeType, bytes, versionGroupId = null, versionNumber = null, parentStorageFileId = null }) {
    const directory = CATEGORY_DIRECTORIES[category];
    if (!directory) throw Object.assign(new Error("Unsupported storage category."), { code: "STORAGE_CATEGORY_INVALID", statusCode: 400 });
    const providerId = typeof providerManager.resolveProviderId === "function"
      ? await providerManager.resolveProviderId({ category })
      : selectedProviderId();
    const now = new Date();
    const versionPath = versionGroupId
      ? `versions/${versionGroupId}/v${versionNumber}/p${Buffer.from(String(parentStorageFileId || ""), "utf8").toString("base64url")}/`
      : "";
    const key = `users/${userId}/${directory}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${versionPath}${randomUUID()}_${safeFileName(fileName)}`;
    const stored = await providerManager.put({
      key,
      body: bytes,
      contentType: String(mimeType || mimeFor(fileName) || "application/octet-stream").slice(0, 160),
      metadata: { ownerUserId: String(userId), category, originalFileName: safeFileName(fileName), ...(versionGroupId ? { versionGroupId, versionNumber, parentStorageFileId } : {}) },
    }, providerId);
    return {
      id: createStorageFileReference(providerId, key),
      fileName: safeFileName(fileName),
      category,
      size: Number(stored?.size) || bytes.length,
      mimeType: stored?.contentType || mimeType || mimeFor(fileName),
      provider: providerId,
      ...(versionGroupId ? { versionGroupId, versionNumber, parentStorageFileId } : {}),
    };
  }

  router.get("/browse", async (req, res, next) => {
    try {
      const { userId } = await getUserContext(req);
      return res.json({ success: true, ...(await listUserFiles(userId, { page: req.query.page, limit: req.query.limit, category: req.query.category || "all" })) });
    } catch (error) { return next(error); }
  });

  async function getFileVersionHistory(userId, versionGroupId, category = "spreadsheet") {
    const result = await listUserFiles(userId, { category, versionGroupId, page: 1, limit: 200 });
    const versions = [...result.items];
    // The first/original file may predate version tracking. Include it from the
    // parent reference stored on the first edited version without copying bytes.
    for (const version of [...versions]) {
      const parentId = version.parentStorageFileId;
      if (!parentId || versions.some((item) => item.id === parentId)) continue;
      const parentRef = parseStorageFileReference(parentId, userId);
      if (!parentRef) continue;
      versions.push({
        id: parentId,
        name: displayNameFromKey(parentRef.key),
        relativePath: parentRef.key.slice(`users/${userId}/`.length),
        category,
        mimeType: mimeFor(displayNameFromKey(parentRef.key)),
        size: 0,
        modifiedAt: null,
        provider: parentRef.providerId,
        versionGroupId,
        versionNumber: Math.max(1, (Number(version.versionNumber) || 2) - 1),
        parentStorageFileId: null,
        originalVersion: true,
      });
    }
    versions.sort((left, right) => (Number(left.versionNumber) || 0) - (Number(right.versionNumber) || 0));
    return versions;
  }

  router.get("/versions/:versionGroupId", async (req, res, next) => {
    try {
      const { userId } = await getUserContext(req);
      const versionGroupId = String(req.params.versionGroupId || "");
      if (!/^[0-9a-f-]{36}$/i.test(versionGroupId)) {
        return res.status(400).json({ success: false, code: "STORAGE_VERSION_GROUP_INVALID", message: "File version group is invalid." });
      }
      const category = String(req.query.category || "spreadsheet");
      if (!["spreadsheet", "document"].includes(category)) {
        return res.status(400).json({ success: false, code: "STORAGE_VERSION_CATEGORY_INVALID", message: "Version history is not enabled for this file category." });
      }
      const versions = await getFileVersionHistory(userId, versionGroupId, category);
      return res.json({ success: true, data: { versionGroupId, category, versions } });
    } catch (error) { return next(error); }
  });

  router.get("/files/:fileId/versions", async (req, res, next) => {
    try {
      const { userId } = await getUserContext(req);
      const fileId = String(req.params.fileId || "");
      const fileRef = parseStorageFileReference(fileId, userId);
      if (!fileRef) return res.status(404).json({ success: false, code: "STORAGE_FILE_NOT_FOUND", message: "File was not found in your storage." });
      const category = categoryForKey(fileRef.key);
      if (!["spreadsheet", "document"].includes(category)) {
        return res.json({ success: true, data: { versionGroupId: null, category, versions: [] } });
      }
      const candidates = await listUserFiles(userId, { category, page: 1, limit: 200 });
      const childVersion = candidates.items.find((item) => item.parentStorageFileId === fileId);
      const ownVersion = candidates.items.find((item) => item.id === fileId && item.versionGroupId);
      const versionGroupId = ownVersion?.versionGroupId || childVersion?.versionGroupId || null;
      if (!versionGroupId) return res.json({ success: true, data: { versionGroupId: null, category, versions: [] } });
      const versions = await getFileVersionHistory(userId, versionGroupId, category);
      return res.json({ success: true, data: { versionGroupId, category, versions } });
    } catch (error) { return next(error); }
  });

  router.get("/search", async (req, res, next) => {
    try {
      const { userId } = await getUserContext(req);
      return res.json({ success: true, ...(await listUserFiles(userId, { query: req.query.q || "", page: req.query.page, limit: req.query.limit, category: req.query.category || "all" })) });
    } catch (error) { return next(error); }
  });

  router.post("/files", async (req, res, next) => {
    try {
      const { userId } = await getUserContext(req);
      const category = String(req.body?.category || "document");
      const bytes = decodeBase64(req.body?.contentBase64);
      if (!bytes) return res.status(413).json({ success: false, code: "STORAGE_UPLOAD_INVALID_OR_TOO_LARGE", message: "File content must be valid base64 and no larger than 12 MB." });
      const data = await storeUserFile(userId, {
        category, fileName: req.body?.fileName,
        mimeType: req.body?.mimeType,
        bytes,
      });
      logger?.info?.("storage.user_file.saved", { userId, category, size: bytes.length, provider: data.provider });
      return res.status(201).json({ success: true, data });
    } catch (error) { return next(error); }
  });

  router.get("/files/:fileId/content", async (req, res, next) => {
    try {
      const { userId } = await getUserContext(req);
      const file = await resolveStoredFile(userId, req.params.fileId);
      if (!file) return res.status(404).json({ success: false, code: "STORAGE_FILE_NOT_FOUND", message: "File was not found in your storage." });
      const body = file.body;
      res.setHeader("Content-Type", file.mimeType);
      res.setHeader("Content-Length", String(body.length));
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Disposition", (req.query.download === "true" ? "attachment" : "inline") + "; filename*=UTF-8''" + encodeURIComponent(file.name));
      const range = req.headers.range;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match) return res.status(416).end();
        const start = match[1] ? Number(match[1]) : Math.max(0, body.length - Number(match[2] || 0));
        const end = match[2] && match[1] ? Number(match[2]) : body.length - 1;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= body.length) return res.status(416).end();
        const safeEnd = Math.min(end, body.length - 1);
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${safeEnd}/${body.length}`);
        res.setHeader("Content-Length", String(safeEnd - start + 1));
        return res.end(body.subarray(start, safeEnd + 1));
      }
      return res.end(body);
    } catch (error) {
      logger?.warn?.("storage.user_file.fetch_failed", { code: error?.code || "STORAGE_FETCH_FAILED" });
      return next(error);
    }
  });

  async function cleanupExpiredUploads(userTempRoot, now = Date.now()) {
    const uploadsRoot = path.join(userTempRoot, "temporary", "uploads");
    let entries = [];
    try { entries = await fs.readdir(uploadsRoot, { withFileTypes: true }); }
    catch (error) { if (error?.code === "ENOENT") return 0; throw error; }
    let removed = 0;
    for (const entry of entries.slice(0, 100)) {
      if (!entry.isDirectory() || !/^[0-9a-f-]{36}$/i.test(entry.name)) continue;
      const directory = path.join(uploadsRoot, entry.name);
      try {
        const manifest = JSON.parse(await fs.readFile(path.join(directory, "manifest.json"), "utf8"));
        if (Number(manifest.userId) !== Number(path.basename(userTempRoot)) || !Number.isFinite(Number(manifest.createdAt))) continue;
        if (now - Number(manifest.createdAt) > 60 * 60 * 1000) {
          await fs.rm(directory, { recursive: true, force: true });
          removed += 1;
        }
      } catch (error) {
        if (error?.code === "ENOENT" || error instanceof SyntaxError) continue;
        throw error;
      }
    }
    return removed;
  }

  router.post("/uploads/init", async (req, res, next) => {
    try {
      const { userId, userTempRoot } = await getUserContext(req);
      await cleanupExpiredUploads(userTempRoot);
      const category = String(req.body?.category || "document");
      if (!CATEGORY_DIRECTORIES[category]) return res.status(400).json({ success: false, code: "STORAGE_CATEGORY_INVALID", message: "Unsupported storage category." });
      const uploadProviderId = typeof providerManager.resolveProviderId === "function"
        ? await providerManager.resolveProviderId({ category })
        : selectedProviderId();
      const fileName = safeFileName(req.body?.fileName);
      const versionGroupId = req.body?.versionGroupId == null ? null : String(req.body.versionGroupId);
      const versionNumber = req.body?.versionNumber == null ? null : Number(req.body.versionNumber);
      const parentStorageFileId = req.body?.parentStorageFileId == null ? null : String(req.body.parentStorageFileId);
      if (versionGroupId !== null && (!["spreadsheet", "document"].includes(category) || !/^[0-9a-f-]{36}$/i.test(versionGroupId) ||
          !Number.isSafeInteger(versionNumber) || versionNumber < 1 || versionNumber > 10000 ||
          (parentStorageFileId !== null && (parentStorageFileId.length > 512 || !/^[A-Za-z0-9_-]+$/.test(parentStorageFileId))))) {
        return res.status(400).json({ success: false, code: "STORAGE_VERSION_METADATA_INVALID", message: "File version metadata is invalid." });
      }
      const size = Number(req.body?.size);
      const totalChunks = Number(req.body?.totalChunks);
      if (!Number.isSafeInteger(size) || size < 1 || size > MAX_CHUNKED_FILE_BYTES ||
          !Number.isSafeInteger(totalChunks) || totalChunks < 1 || totalChunks > 40 ||
          totalChunks !== Math.ceil(size / CHUNK_SIZE)) {
        return res.status(413).json({ success: false, code: "STORAGE_UPLOAD_SIZE_INVALID", message: "Uploads must be between 1 byte and 40 MB and use 1 MB chunks." });
      }
      const uploadId = randomUUID();
      const uploadDirectory = path.join(userTempRoot, "temporary", "uploads", uploadId);
      await fs.mkdir(uploadDirectory, { recursive: true, mode: 0o700 });
      await fs.writeFile(path.join(uploadDirectory, "manifest.json"), JSON.stringify({
        uploadId, category, fileName, mimeType: String(req.body?.mimeType || mimeFor(fileName)).slice(0, 160),
        size, chunkSize: CHUNK_SIZE, totalChunks, createdAt: Date.now(), userId,
        versionGroupId, versionNumber, parentStorageFileId,
      }), { flag: "wx", mode: 0o600 });
      return res.status(201).json({ success: true, data: { uploadId, chunkSize: CHUNK_SIZE, totalChunks, provider: uploadProviderId } });
    } catch (error) { return next(error); }
  });

  router.post("/uploads/:uploadId/cancel", async (req, res, next) => {
    try {
      const { userId, userTempRoot } = await getUserContext(req);
      const { uploadId } = req.params;
      if (!/^[0-9a-f-]{36}$/i.test(uploadId)) return res.status(400).json({ success: false, code: "STORAGE_UPLOAD_ID_INVALID", message: "Upload identifier is invalid." });
      const uploadDirectory = path.join(userTempRoot, "temporary", "uploads", uploadId);
      let manifest;
      try { manifest = JSON.parse(await fs.readFile(path.join(uploadDirectory, "manifest.json"), "utf8")); }
      catch (error) {
        if (error?.code === "ENOENT") return res.status(404).json({ success: false, code: "STORAGE_UPLOAD_NOT_FOUND", message: "Upload session was not found." });
        throw error;
      }
      if (Number(manifest.userId) !== userId) return res.status(404).json({ success: false, code: "STORAGE_UPLOAD_NOT_FOUND", message: "Upload session was not found." });
      await fs.rm(uploadDirectory, { recursive: true, force: true });
      return res.json({ success: true, data: { uploadId, cancelled: true } });
    } catch (error) { return next(error); }
  });

  router.post("/uploads/:uploadId/chunks/:chunkIndex", async (req, res, next) => {
    try {
      const { userId, userTempRoot } = await getUserContext(req);
      const { uploadId, chunkIndex } = req.params;
      if (!/^[0-9a-f-]{36}$/i.test(uploadId)) return res.status(400).json({ success: false, code: "STORAGE_UPLOAD_ID_INVALID", message: "Upload identifier is invalid." });
      const index = Number(chunkIndex);
      const uploadDirectory = path.join(userTempRoot, "temporary", "uploads", uploadId);
      const manifest = JSON.parse(await fs.readFile(path.join(uploadDirectory, "manifest.json"), "utf8"));
      if (Number(manifest.userId) !== userId || Date.now() - manifest.createdAt > 60 * 60 * 1000) {
        await fs.rm(uploadDirectory, { recursive: true, force: true });
        return res.status(410).json({ success: false, code: "STORAGE_UPLOAD_EXPIRED", message: "Upload session expired. Start the upload again." });
      }
      if (!Number.isSafeInteger(index) || index < 0 || index >= manifest.totalChunks) return res.status(400).json({ success: false, code: "STORAGE_CHUNK_INDEX_INVALID", message: "Chunk index is invalid." });
      const bytes = decodeBase64(req.body?.contentBase64, CHUNK_SIZE);
      const expectedBytes = index === manifest.totalChunks - 1 ? manifest.size - index * manifest.chunkSize : manifest.chunkSize;
      if (!bytes || bytes.length !== expectedBytes || bytes.length > manifest.chunkSize) return res.status(400).json({ success: false, code: "STORAGE_CHUNK_SIZE_INVALID", message: "Chunk content or size is invalid." });
      const chunkPath = path.join(uploadDirectory, String(index).padStart(4, "0") + ".part");
      try { await fs.writeFile(chunkPath, bytes, { flag: "wx", mode: 0o600 }); }
      catch (writeError) {
        if (writeError?.code !== "EEXIST") throw writeError;
        const existingBytes = await fs.readFile(chunkPath);
        if (!existingBytes.equals(bytes)) return res.status(409).json({ success: false, code: "STORAGE_CHUNK_CONFLICT", message: "A different payload was already received for this upload chunk." });
      }
      return res.status(200).json({ success: true, data: { uploadId, chunkIndex: index, receivedBytes: bytes.length } });
    } catch (error) {
      if (error?.code === "ENOENT") return res.status(404).json({ success: false, code: "STORAGE_UPLOAD_NOT_FOUND", message: "Upload session was not found." });
      return next(error);
    }
  });

  router.post("/uploads/:uploadId/complete", async (req, res, next) => {
    try {
      const { userId, userTempRoot } = await getUserContext(req);
      const { uploadId } = req.params;
      if (!/^[0-9a-f-]{36}$/i.test(uploadId)) return res.status(400).json({ success: false, code: "STORAGE_UPLOAD_ID_INVALID", message: "Upload identifier is invalid." });
      const uploadDirectory = path.join(userTempRoot, "temporary", "uploads", uploadId);
      const manifestPath = path.join(uploadDirectory, "manifest.json");
      const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
      if (Number(manifest.userId) !== userId || Date.now() - manifest.createdAt > 60 * 60 * 1000) {
        await fs.rm(uploadDirectory, { recursive: true, force: true });
        return res.status(410).json({ success: false, code: "STORAGE_UPLOAD_EXPIRED", message: "Upload session expired. Start the upload again." });
      }
      const chunks = [];
      for (let index = 0; index < manifest.totalChunks; index += 1) {
        chunks.push(await fs.readFile(path.join(uploadDirectory, String(index).padStart(4, "0") + ".part")));
      }
      const bytes = Buffer.concat(chunks);
      if (bytes.length !== manifest.size) return res.status(400).json({ success: false, code: "STORAGE_UPLOAD_INCOMPLETE", message: "Some upload chunks are missing or invalid." });
      const data = await storeUserFile(userId, {
        category: manifest.category,
        fileName: manifest.fileName,
        mimeType: manifest.mimeType,
        bytes,
        versionGroupId: manifest.versionGroupId || null,
        versionNumber: manifest.versionNumber || null,
        parentStorageFileId: manifest.parentStorageFileId || null,
      });
      await fs.rm(uploadDirectory, { recursive: true, force: true });
      logger?.info?.("storage.user_file.chunk_upload_completed", { userId, category: manifest.category, size: bytes.length, provider: data.provider });
      return res.status(201).json({ success: true, data });
    } catch (error) {
      if (error?.code === "ENOENT") return res.status(409).json({ success: false, code: "STORAGE_UPLOAD_INCOMPLETE", message: "Some upload chunks are missing." });
      return next(error);
    }
  });

  return router;
}
