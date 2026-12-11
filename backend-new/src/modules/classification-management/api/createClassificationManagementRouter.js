import { Router } from "express";

function requireMasterAdmin(req, res, next) {
  if (req.auth?.isMasterAdmin !== true || Number(req.auth?.roleId) !== 1) {
    return res.status(403).json({ success: false, code: "MASTER_ADMIN_REQUIRED", message: "Only the Master Admin can generate or change shared management collection status." });
  }
  return next();
}

export function createClassificationManagementRouter({ authenticate, service, progressService = null, logger = null } = {}) {
  if (typeof authenticate !== "function" || !service) throw new TypeError("Authentication and classification management service are required.");
  const router = Router();
  router.use(authenticate);

  router.get("/", async (req, res) => {
    try {
      const data = await service.list({ ownerUserId: req.auth?.userId, typeKey: req.query.typeKey, status: req.query.status || "ALL", search: req.query.search });
      const summary = await service.getSummary({ ownerUserId: req.auth?.userId });
      return res.status(200).json({ success: true, data, total: data.length, summary });
    } catch (error) {
      return res.status(error.statusCode || 500).json({ success: false, code: error.code || "CLASSIFICATION_MANAGEMENT_LIST_FAILED", message: error.statusCode ? error.message : "Unable to load management definitions." });
    }
  });

  router.post("/generate", requireMasterAdmin, async (req, res) => {
    const progressId = String(req.body?.progressId || "");
    const reportable = progressService && /^[0-9a-f-]{36}$/i.test(progressId);
    try {
      if (reportable) await progressService.update(progressId, { progress: 3, stage: "Starting Management Collections generation", ownerUserId: req.auth?.userId });
      const data = await service.generate({
        ownerUserId: req.auth?.userId, typeKey: req.body?.typeKey || req.query.typeKey || null,
        instruction: req.body?.instruction, responseLanguage: req.body?.responseLanguage || "auto",
        onProgress: reportable ? (update) => progressService.update(progressId, update) : undefined,
      });
      if (reportable) await progressService.complete(progressId);
      return res.status(201).json({ success: true, message: "Human-related Management Collections generated as drafts for the selected Classification Types.", data });
    } catch (error) {
      if (reportable) { try { await progressService.fail(progressId, error?.message); } catch { /* ignore telemetry failures */ } }
      logger?.warn?.("classification.management_generation.failed", { code: error.code || "AI_CLASSIFICATION_MANAGEMENT_GENERATION_FAILED", userId: req.auth?.userId });
      return res.status(error.statusCode || 502).json({ success: false, code: error.code || "AI_CLASSIFICATION_MANAGEMENT_GENERATION_FAILED", message: error.statusCode ? error.message : "AI management generation failed. No definitions were saved." });
    }
  });

  router.patch("/:managementKey/status", requireMasterAdmin, async (req, res) => {
    try {
      const data = await service.setStatus({ ownerUserId: req.auth?.userId, managementKey: req.params.managementKey, status: req.body?.status });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return res.status(error.statusCode || 500).json({ success: false, code: error.code || "CLASSIFICATION_MANAGEMENT_STATUS_FAILED", message: error.statusCode ? error.message : "Unable to update management collection status." });
    }
  });
  return router;
}
