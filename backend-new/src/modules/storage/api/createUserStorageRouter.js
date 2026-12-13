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

  return router;
}
