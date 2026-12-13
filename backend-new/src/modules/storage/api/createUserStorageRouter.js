import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { createServerStorageService } from "../infrastructure/createServerStorageService.js";
import { createStorageDirectoryStructure } from "../infrastructure/directoryStructureManager.js";

const MAX_FILE_BYTES = 12 * 1024 * 1024;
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

function decodeBase64(value) {
  if (typeof value !== "string" || !value || value.length > Math.ceil(MAX_FILE_BYTES * 4 / 3) + 8) return null;
  const normalized = value.replace(/^data:[^,]*;base64,/i, "");
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(normalized)) return null;
  const buffer = Buffer.from(normalized, "base64");
  if (!buffer.length || buffer.length > MAX_FILE_BYTES || buffer.toString("base64") !== normalized) return null;
  return buffer;
}

export function createUserStorageRouter({ authenticate, rootPath, logger } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Storage authentication middleware is required.");
  if (typeof rootPath !== "string" || !rootPath.trim()) throw new TypeError("Server storage root is required.");

  const router = Router();
  router.use(authenticate);

  async function getUserStorage(req) {
    const userId = Number(req.auth?.userId);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw Object.assign(new Error("Authenticated user identity is required."), { statusCode: 401, code: "STORAGE_USER_REQUIRED" });
    }
    const userRoot = path.join(path.resolve(rootPath), "users", String(userId));
    await createStorageDirectoryStructure({ rootPath: userRoot });
    return { userId, userRoot, service: createServerStorageService({ rootPath: userRoot }) };
  }

  router.get("/browse", async (req, res, next) => {
    try {
      const { service } = await getUserStorage(req);
      const data = await service.list({ page: req.query.page, limit: req.query.limit, category: req.query.category || "all" });
      return res.json({ success: true, ...data });
    } catch (error) { return next(error); }
  });

  router.get("/search", async (req, res, next) => {
    try {
      const { service } = await getUserStorage(req);
      const data = await service.list({ query: req.query.q || "", page: req.query.page, limit: req.query.limit, category: req.query.category || "all" });
      return res.json({ success: true, ...data });
    } catch (error) { return next(error); }
  });

  router.post("/files", async (req, res, next) => {
    try {
      const { userId, userRoot, service } = await getUserStorage(req);
      const category = String(req.body?.category || "document");
      const directory = CATEGORY_DIRECTORIES[category];
      if (!directory) return res.status(400).json({ success: false, code: "STORAGE_CATEGORY_INVALID", message: "Unsupported storage category." });
      const bytes = decodeBase64(req.body?.contentBase64);
      if (!bytes) return res.status(413).json({ success: false, code: "STORAGE_UPLOAD_INVALID_OR_TOO_LARGE", message: "File content must be valid base64 and no larger than 12 MB." });
      const fileName = safeFileName(req.body?.fileName);
      const now = new Date();
      const relativeDirectory = path.join(directory, String(now.getUTCFullYear()), String(now.getUTCMonth() + 1).padStart(2, "0"));
      const absoluteDirectory = path.join(userRoot, relativeDirectory);
      await fs.mkdir(absoluteDirectory, { recursive: true });
      const [realRoot, realDirectory] = await Promise.all([fs.realpath(userRoot), fs.realpath(absoluteDirectory)]);
      const directoryRelative = path.relative(realRoot, realDirectory);
      if (directoryRelative === ".." || directoryRelative.startsWith(".." + path.sep) || path.isAbsolute(directoryRelative)) {
        throw Object.assign(new Error("Storage directory resolved outside the authenticated user's root."), { code: "STORAGE_PATH_ESCAPE" });
      }
      const storedName = randomUUID() + "_" + fileName;
      const absolutePath = path.join(realDirectory, storedName);
      await fs.writeFile(absolutePath, bytes, { flag: "wx", mode: 0o600 });
      const relativePath = path.relative(realRoot, absolutePath).split(path.sep).join("/");
      const id = createHash("sha256").update(relativePath.split(path.sep).join("/")).digest("hex");
      const storedFile = await service.resolveFile(id);
      if (!storedFile) {
        await fs.rm(absolutePath, { force: true });
        throw Object.assign(new Error("Stored file could not be resolved after upload."), { code: "STORAGE_FILE_INDEX_FAILED" });
      }
      logger?.info?.("storage.user_file.saved", { userId, category, size: bytes.length });
      return res.status(201).json({ success: true, data: { id, fileName, category, size: bytes.length, mimeType: storedFile.mimeType } });
    } catch (error) { return next(error); }
  });

  router.get("/files/:fileId/content", async (req, res, next) => {
    try {
      const { service } = await getUserStorage(req);
      const file = await service.resolveFile(req.params.fileId);
      if (!file) return res.status(404).json({ success: false, code: "STORAGE_FILE_NOT_FOUND", message: "File was not found in your storage." });
      res.setHeader("Content-Type", file.mimeType);
      res.setHeader("Content-Length", String(file.size));
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Disposition", (req.query.download === "true" ? "attachment" : "inline") + "; filename*=UTF-8''" + encodeURIComponent(file.name));
      const range = req.headers.range;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match) return res.status(416).end();
        const start = match[1] ? Number(match[1]) : Math.max(0, file.size - Number(match[2] || 0));
        const end = match[2] && match[1] ? Number(match[2]) : file.size - 1;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= file.size) return res.status(416).end();
        const safeEnd = Math.min(end, file.size - 1);
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${safeEnd}/${file.size}`);
        res.setHeader("Content-Length", String(safeEnd - start + 1));
        return (await import("node:fs")).createReadStream(file.absolutePath, { start, end: safeEnd }).on("error", next).pipe(res);
      }
      return (await import("node:fs")).createReadStream(file.absolutePath).on("error", next).pipe(res);
    } catch (error) {
      logger?.warn?.("storage.user_file.fetch_failed", { code: error?.code || "STORAGE_FETCH_FAILED" });
      return next(error);
    }
  });

  async function cleanupExpiredUploads(userRoot, now = Date.now()) {
    const uploadsRoot = path.join(userRoot, "temporary", "uploads");
    let entries = [];
    try { entries = await fs.readdir(uploadsRoot, { withFileTypes: true }); }
    catch (error) { if (error?.code === "ENOENT") return 0; throw error; }
    let removed = 0;
    for (const entry of entries.slice(0, 100)) {
      if (!entry.isDirectory() || !/^[0-9a-f-]{36}$/i.test(entry.name)) continue;
      const directory = path.join(uploadsRoot, entry.name);
      try {
        const manifest = JSON.parse(await fs.readFile(path.join(directory, "manifest.json"), "utf8"));
        if (Number(manifest.userId) === Number(path.basename(path.dirname(path.dirname(userRoot)))) ||
            !Number.isFinite(Number(manifest.createdAt))) continue;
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
      const { userRoot } = await getUserStorage(req);
      await cleanupExpiredUploads(userRoot);
      const category = String(req.body?.category || "document");
      if (!CATEGORY_DIRECTORIES[category]) return res.status(400).json({ success: false, code: "STORAGE_CATEGORY_INVALID", message: "Unsupported storage category." });
      const fileName = safeFileName(req.body?.fileName);
      const size = Number(req.body?.size);
      const chunkSize = 1024 * 1024;
      const totalChunks = Number(req.body?.totalChunks);
      if (!Number.isSafeInteger(size) || size < 1 || size > 40 * 1024 * 1024 ||
          !Number.isSafeInteger(totalChunks) || totalChunks < 1 || totalChunks > 40 ||
          totalChunks !== Math.ceil(size / chunkSize)) {
        return res.status(413).json({ success: false, code: "STORAGE_UPLOAD_SIZE_INVALID", message: "Uploads must be between 1 byte and 40 MB and use 1 MB chunks." });
      }
      const uploadId = randomUUID();
      const uploadDirectory = path.join(userRoot, "temporary", "uploads", uploadId);
      await fs.mkdir(uploadDirectory, { recursive: true, mode: 0o700 });
      await fs.writeFile(path.join(uploadDirectory, "manifest.json"), JSON.stringify({
        uploadId, category, fileName, mimeType: String(req.body?.mimeType || "application/octet-stream").slice(0, 160),
        size, chunkSize, totalChunks, createdAt: Date.now(), userId: Number(req.auth.userId),
      }), { flag: "wx", mode: 0o600 });
      return res.status(201).json({ success: true, data: { uploadId, chunkSize, totalChunks } });
    } catch (error) { return next(error); }
  });

  router.post("/uploads/:uploadId/cancel", async (req, res, next) => {
    try {
      const { userRoot } = await getUserStorage(req);
      const { uploadId } = req.params;
      if (!/^[0-9a-f-]{36}$/i.test(uploadId)) return res.status(400).json({ success: false, code: "STORAGE_UPLOAD_ID_INVALID", message: "Upload identifier is invalid." });
      const uploadDirectory = path.join(userRoot, "temporary", "uploads", uploadId);
      let manifest;
      try { manifest = JSON.parse(await fs.readFile(path.join(uploadDirectory, "manifest.json"), "utf8")); }
      catch (error) {
        if (error?.code === "ENOENT") return res.status(404).json({ success: false, code: "STORAGE_UPLOAD_NOT_FOUND", message: "Upload session was not found." });
        throw error;
      }
      if (Number(manifest.userId) !== Number(req.auth.userId)) return res.status(404).json({ success: false, code: "STORAGE_UPLOAD_NOT_FOUND", message: "Upload session was not found." });
      await fs.rm(uploadDirectory, { recursive: true, force: true });
      return res.json({ success: true, data: { uploadId, cancelled: true } });
    } catch (error) { return next(error); }
  });

  router.post("/uploads/:uploadId/chunks/:chunkIndex", async (req, res, next) => {
    try {
      const { userRoot } = await getUserStorage(req);
      const { uploadId, chunkIndex } = req.params;
      if (!/^[0-9a-f-]{36}$/i.test(uploadId)) return res.status(400).json({ success: false, code: "STORAGE_UPLOAD_ID_INVALID", message: "Upload identifier is invalid." });
      const index = Number(chunkIndex);
      const uploadDirectory = path.join(userRoot, "temporary", "uploads", uploadId);
      const manifest = JSON.parse(await fs.readFile(path.join(uploadDirectory, "manifest.json"), "utf8"));
      if (Number(manifest.userId) !== Number(req.auth.userId) || Date.now() - manifest.createdAt > 60 * 60 * 1000) {
        await fs.rm(uploadDirectory, { recursive: true, force: true });
        return res.status(410).json({ success: false, code: "STORAGE_UPLOAD_EXPIRED", message: "Upload session expired. Start the upload again." });
      }
      if (!Number.isSafeInteger(index) || index < 0 || index >= manifest.totalChunks) return res.status(400).json({ success: false, code: "STORAGE_CHUNK_INDEX_INVALID", message: "Chunk index is invalid." });
      const bytes = decodeBase64(req.body?.contentBase64);
      const expectedBytes = index === manifest.totalChunks - 1 ? manifest.size - index * manifest.chunkSize : manifest.chunkSize;
      if (!bytes || bytes.length !== expectedBytes || bytes.length > manifest.chunkSize) return res.status(400).json({ success: false, code: "STORAGE_CHUNK_SIZE_INVALID", message: "Chunk content or size is invalid." });
      const chunkPath = path.join(uploadDirectory, String(index).padStart(4, "0") + ".part");
      try {
        await fs.writeFile(chunkPath, bytes, { flag: "wx", mode: 0o600 });
      } catch (writeError) {
        if (writeError?.code !== "EEXIST") throw writeError;
        const existingBytes = await fs.readFile(chunkPath);
        if (!existingBytes.equals(bytes)) return res.status(409).json({ success: false, code: "STORAGE_CHUNK_CONFLICT", message: "A different payload was already received for this upload chunk." });
      }
      return res.status(200).json({ success: true, data: { uploadId, chunkIndex: index, receivedBytes: bytes.length, duplicate: false } });
    } catch (error) {
      if (error?.code === "ENOENT") return res.status(404).json({ success: false, code: "STORAGE_UPLOAD_NOT_FOUND", message: "Upload session was not found." });
      return next(error);
    }
  });

  router.post("/uploads/:uploadId/complete", async (req, res, next) => {
    try {
      const { userId, userRoot, service } = await getUserStorage(req);
      const { uploadId } = req.params;
      if (!/^[0-9a-f-]{36}$/i.test(uploadId)) return res.status(400).json({ success: false, code: "STORAGE_UPLOAD_ID_INVALID", message: "Upload identifier is invalid." });
      const uploadDirectory = path.join(userRoot, "temporary", "uploads", uploadId);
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
      const now = new Date();
      const relativeDirectory = path.join(CATEGORY_DIRECTORIES[manifest.category], String(now.getUTCFullYear()), String(now.getUTCMonth() + 1).padStart(2, "0"));
      const absoluteDirectory = path.join(userRoot, relativeDirectory);
      await fs.mkdir(absoluteDirectory, { recursive: true });
      const [realRoot, realDirectory] = await Promise.all([fs.realpath(userRoot), fs.realpath(absoluteDirectory)]);
      const directoryRelative = path.relative(realRoot, realDirectory);
      if (directoryRelative === ".." || directoryRelative.startsWith(".." + path.sep) || path.isAbsolute(directoryRelative)) throw Object.assign(new Error("Storage directory resolved outside the authenticated user's root."), { code: "STORAGE_PATH_ESCAPE" });
      const storedName = randomUUID() + "_" + manifest.fileName;
      const absolutePath = path.join(realDirectory, storedName);
      await fs.writeFile(absolutePath, bytes, { flag: "wx", mode: 0o600 });
      const relativePath = path.relative(realRoot, absolutePath).split(path.sep).join("/");
      const id = createHash("sha256").update(relativePath).digest("hex");
      const storedFile = await service.resolveFile(id);
      if (!storedFile) {
        await fs.rm(absolutePath, { force: true });
        throw Object.assign(new Error("Stored file could not be resolved after upload."), { code: "STORAGE_FILE_INDEX_FAILED" });
      }
      await fs.rm(uploadDirectory, { recursive: true, force: true });
      logger?.info?.("storage.user_file.chunk_upload_completed", { userId, category: manifest.category, size: bytes.length });
      return res.status(201).json({ success: true, data: { id, fileName: manifest.fileName, category: manifest.category, size: bytes.length, mimeType: storedFile.mimeType } });
    } catch (error) {
      if (error?.code === "ENOENT") return res.status(409).json({ success: false, code: "STORAGE_UPLOAD_INCOMPLETE", message: "Some upload chunks are missing." });
      return next(error);
    }
  });

  return router;
}
