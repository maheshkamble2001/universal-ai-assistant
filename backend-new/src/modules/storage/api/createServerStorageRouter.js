import { Router } from "express";
import { createReadStream } from "node:fs";
import path from "node:path";
import { createServerStorageService } from "../infrastructure/createServerStorageService.js";
import { createStorageDirectoryStructure } from "../infrastructure/directoryStructureManager.js";

export function createServerStorageRouter({ authenticate, rootPath, logger } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Storage authentication middleware is required.");
  if (typeof rootPath !== "string" || !rootPath.trim()) throw new TypeError("Server storage root is required.");
  const router = Router();
  router.use(authenticate);

  async function getUserService(req) {
    const userId = Number(req.auth?.userId);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw Object.assign(new Error("Authenticated user identity is required."), { statusCode: 401, code: "STORAGE_USER_REQUIRED" });
    }
    const userRoot = path.join(path.resolve(rootPath), "users", String(userId));
    await createStorageDirectoryStructure({ rootPath: userRoot });
    return createServerStorageService({ rootPath: userRoot });
  }

  router.get("/browse", async (req, res, next) => {
    try {
      const service = await getUserService(req);
      const result = await service.list({ page: req.query.page, limit: req.query.limit, category: req.query.category || "all" });
      return res.json({ success: true, ...result });
    } catch (error) { return next(error); }
  });

  router.get("/search", async (req, res, next) => {
    try {
      const service = await getUserService(req);
      const result = await service.list({ query: req.query.q || "", page: req.query.page, limit: req.query.limit, category: req.query.category || "all" });
      return res.json({ success: true, ...result });
    } catch (error) { return next(error); }
  });

  router.get("/files/:fileId/content", async (req, res, next) => {
    try {
      const service = await getUserService(req);
      const file = await service.resolveFile(req.params.fileId);
      if (!file) return res.status(404).json({ success: false, code: "STORAGE_FILE_NOT_FOUND", message: "The requested file was not found in your storage." });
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
        return createReadStream(file.absolutePath, { start, end: safeEnd }).on("error", next).pipe(res);
      }
      return createReadStream(file.absolutePath).on("error", next).pipe(res);
    } catch (error) {
      logger?.warn?.("storage.file_fetch.failed", { code: error?.code || "STORAGE_FETCH_FAILED" });
      return next(error);
    }
  });
  return router;
}
