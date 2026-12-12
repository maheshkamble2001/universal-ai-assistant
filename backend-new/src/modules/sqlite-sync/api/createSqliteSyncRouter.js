import { Router } from "express";
import { createSqliteSyncService } from "../application/createSqliteSyncService.js";

export function createSqliteSyncRouter({ models, authenticate, encryptionKey, allowedTables, encryptionEnabled = false, logger = null } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  if (!encryptionEnabled) {
    router.use((_req, res) => res.status(503).json({
      success: false,
      code: "SQLITE_SYNC_ENCRYPTION_REQUIRED",
      message: "SQLite synchronization is disabled until transport encryption is enabled.",
    }));
  
  router.post("/events/pull", async (req, res, next) => {
    try {
      const result = await service.pullEvents({
        userId: req.auth?.userId,
        deviceId: req.body?.deviceId,
        cursor: req.body?.cursor,
        limit: req.body?.limit,
      });
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      logger?.warn?.("sqlite_sync.pull.failed", { code: error?.code || "SQLITE_SYNC_PULL_FAILED" });
      return next(error);
    }
  });

  return router;
  }

  const service = createSqliteSyncService({ models, encryptionKey, allowedTables });
  router.use(authenticate);

  router.post("/devices/register", async (req, res, next) => {
    try {
      const result = await service.registerDevice({
        userId: req.auth?.userId,
        deviceId: req.body?.deviceId,
        deviceName: req.body?.deviceName,
      });
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      logger?.warn?.("sqlite_sync.device_registration.failed", { code: error?.code || "SQLITE_SYNC_DEVICE_REGISTRATION_FAILED" });
      return next(error);
    }
  });

  router.post("/events/batch", async (req, res, next) => {
    try {
      const result = await service.receiveBatch({
        userId: req.auth?.userId,
        deviceId: req.body?.deviceId,
        events: req.body?.events,
      });
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      logger?.warn?.("sqlite_sync.batch.failed", { code: error?.code || "SQLITE_SYNC_BATCH_FAILED" });
      return next(error);
    }
  });

  return router;
}
