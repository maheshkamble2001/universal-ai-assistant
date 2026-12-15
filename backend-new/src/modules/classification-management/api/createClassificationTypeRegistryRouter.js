import { Router } from "express";

function masterAdmin(req, res, next) {
  if (req.auth?.isMasterAdmin !== true || Number(req.auth?.roleId) !== 1) {
    return res.status(403).json({ success: false, code: "MASTER_ADMIN_REQUIRED", message: "Only the Master Admin can manage the shared Classification Type Registry." });
  }
  return next();
}

export function createClassificationTypeRegistryRouter({ authenticate, service, progressService = null, logger = null } = {}) {
  if (typeof authenticate !== "function" || !service) throw new TypeError("Authentication and classification type registry service are required.");
  const router = Router();
  router.use(authenticate);
  router.get("/", async (req, res) => {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const result = await service.list({ ownerUserId: req.auth?.userId, page, limit, search: req.query.search, status: req.query.status || "ALL", dimension: req.query.dimension });
      return res.status(200).json({ success: true, data: result.rows, pagination: { page, limit, totalRecords: result.count, totalPages: Math.ceil(result.count / limit) } });
    } catch (error) { return res.status(error.statusCode || 500).json({ success: false, code: error.code || "CLASSIFICATION_TYPE_LIST_FAILED", message: error.statusCode ? error.message : "Unable to load classification types." }); }
  });
  router.get("/:typeKey/records", async (req, res) => {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const result = await service.listValues({ ownerUserId: req.auth?.userId, typeKey: req.params.typeKey, page, limit, search: req.query.search, status: req.query.status || "ACTIVE" });
      return res.status(200).json({ success: true, data: result.rows, pagination: { page, limit, totalRecords: result.count, totalPages: Math.ceil(result.count / limit) } });
    } catch (error) {
      logger?.error?.("classification.value_list.failed", {
        code: error.code || error.original?.code || error.parent?.code || "CLASSIFICATION_VALUE_LIST_FAILED",
        name: error.name || "Error",
        message: error.message || "Unknown classification list error",
        databaseMessage: error.original?.message || error.parent?.message || null,
        typeKey: req.params.typeKey,
        userId: req.auth?.userId,
        stack: error.stack,
      });
      return res.status(error.statusCode || 500).json({
        success: false,
        code: error.code || "CLASSIFICATION_VALUE_LIST_FAILED",
        message: error.statusCode ? error.message : "Unable to load classification records. Check backend log: classification.value_list.failed.",
      });
    }
  });
  router.post("/:typeKey/records/generate", async (req, res) => {
    const progressId = String(req.body?.progressId || "");
    const reportable = progressService && /^[0-9a-f-]{36}$/i.test(progressId);
    try {
      if (reportable) await progressService.update(progressId, { progress: 3, stage: "Starting classification record generation", ownerUserId: req.auth?.userId });
      const data = await service.generateValues({
        ownerUserId: req.auth?.userId, typeKey: req.params.typeKey, instruction: req.body?.instruction,
        count: req.body?.count, responseLanguage: req.body?.responseLanguage, parentId: req.body?.parentId, domain: req.body?.domain || "it", specification: req.body?.specification,
        onProgress: reportable ? (update) => progressService.update(progressId, update) : undefined,
      });
      if (reportable) await progressService.complete(progressId);
      return res.status(200).json({ success: true, message: "Classification data generated.", data });
    } catch (error) {
      if (reportable) { try { await progressService.fail(progressId, error?.message); } catch { /* ignore telemetry failures */ } }
      const databaseError = error.original || error.parent || error.cause || null;
      const errorDetails = {
        code: error.code || databaseError?.code || "AI_CLASSIFICATION_GENERATION_FAILED",
        name: error.name || "Error",
        message: error.message || "Unknown classification generation error",
        databaseCode: databaseError?.code || null,
        databaseMessage: databaseError?.message || null,
        userId: req.auth?.userId,
        typeKey: req.params.typeKey,
        stack: error.stack || null,
        cause: error.cause && error.cause !== databaseError
          ? { name: error.cause.name || "Error", message: error.cause.message || String(error.cause) }
          : null,
      };
      if (typeof logger?.error === "function") {
        logger.error("classification.value_generation.failed", errorDetails);
      } else if (typeof logger?.warn === "function") {
        logger.warn("classification.value_generation.failed", errorDetails);
      } else {
        console.error("classification.value_generation.failed", errorDetails);
      }
      return res.status(error.statusCode || 502).json({
        success: false,
        code: error.code || databaseError?.code || "AI_CLASSIFICATION_GENERATION_FAILED",
        message: error.statusCode ? error.message : "AI classification data generation failed. Check backend log: classification.value_generation.failed.",
      });
    }
  });
  router.post("/:typeKey/records", async (req, res) => {
    try { return res.status(201).json({ success: true, data: await service.createValue({ ownerUserId: req.auth?.userId, typeKey: req.params.typeKey, input: req.body || {} }) }); }
    catch (error) { return res.status(error.statusCode || 500).json({ success: false, code: error.code || "CLASSIFICATION_VALUE_CREATE_FAILED", message: error.statusCode ? error.message : "Unable to create classification record." }); }
  });
  router.patch("/:typeKey/records/:id", async (req, res) => {
    try { return res.status(200).json({ success: true, data: await service.updateValue({ ownerUserId: req.auth?.userId, typeKey: req.params.typeKey, id: req.params.id, input: req.body || {} }) }); }
    catch (error) { return res.status(error.statusCode || 500).json({ success: false, code: error.code || "CLASSIFICATION_VALUE_UPDATE_FAILED", message: error.statusCode ? error.message : "Unable to update classification record." }); }
  });
  router.delete("/:typeKey/records/:id", async (req, res) => {
    try { return res.status(200).json({ success: true, data: await service.archiveValue({ ownerUserId: req.auth?.userId, typeKey: req.params.typeKey, id: req.params.id }) }); }
    catch (error) { return res.status(error.statusCode || 500).json({ success: false, code: error.code || "CLASSIFICATION_VALUE_ARCHIVE_FAILED", message: error.statusCode ? error.message : "Unable to archive classification record." }); }
  });
  router.post("/generate", masterAdmin, async (req, res) => {
    const progressId = String(req.body?.progressId || "");
    const reportable = progressService && /^[0-9a-f-]{36}$/i.test(progressId);
    try {
      if (reportable) await progressService.update(progressId, { progress: 3, stage: "Starting Classification Types generation", ownerUserId: req.auth?.userId });
      const data = await service.generate({
        ownerUserId: req.auth?.userId, instruction: req.body?.instruction, dimensions: req.body?.dimensions,
        count: req.body?.count, responseLanguage: req.body?.responseLanguage,
        onProgress: reportable ? (update) => progressService.update(progressId, update) : undefined,
      });
      if (reportable) await progressService.complete(progressId);
      return res.status(200).json({ success: true, message: "AI classification types generated and saved as drafts.", data });
    } catch (error) {
      if (reportable) { try { await progressService.fail(progressId, error?.message); } catch { /* ignore telemetry failures */ } }
      const databaseError = error.original || error.parent || error.cause || null;
      const errorDetails = {
        code: error.code || databaseError?.code || "AI_CLASSIFICATION_GENERATION_FAILED",
        name: error.name || "Error",
        message: error.message || "Unknown classification type generation error",
        databaseCode: databaseError?.code || null,
        databaseMessage: databaseError?.message || null,
        userId: req.auth?.userId,
        stack: error.stack || null,
      };
      if (typeof logger?.error === "function") {
        logger.error("classification.type_generation.failed", errorDetails);
      } else if (typeof logger?.warn === "function") {
        logger.warn("classification.type_generation.failed", errorDetails);
      } else {
        console.error("classification.type_generation.failed", errorDetails);
      }
      return res.status(error.statusCode || 502).json({
        success: false,
        code: error.code || databaseError?.code || "AI_CLASSIFICATION_GENERATION_FAILED",
        message: error.statusCode ? error.message : "AI classification type generation failed. Check backend log: classification.type_generation.failed.",
      });
    }
  });
  router.post("/", masterAdmin, async (req, res) => {
    try { return res.status(201).json({ success: true, data: await service.create({ ownerUserId: req.auth?.userId, input: req.body || {} }) }); }
    catch (error) { return res.status(error.statusCode || 500).json({ success: false, code: error.code || "CLASSIFICATION_TYPE_CREATE_FAILED", message: error.statusCode ? error.message : "Unable to create classification type." }); }
  });
  router.delete("/:id", masterAdmin, async (req, res) => {
    try {
      return res.status(200).json({ success: true, data: await service.archive({ ownerUserId: req.auth?.userId, id: req.params.id }) });
    } catch (error) {
      return res.status(error.statusCode || 500).json({ success: false, code: error.code || "CLASSIFICATION_TYPE_ARCHIVE_FAILED", message: error.statusCode ? error.message : "Unable to archive classification type." });
    }
  });
  router.patch("/:id", masterAdmin, async (req, res) => {
    try { return res.status(200).json({ success: true, data: await service.update({ ownerUserId: req.auth?.userId, id: req.params.id, input: req.body || {} }) }); }
    catch (error) { return res.status(error.statusCode || 500).json({ success: false, code: error.code || "CLASSIFICATION_TYPE_UPDATE_FAILED", message: error.statusCode ? error.message : "Unable to update classification type." }); }
  });
  return router;
}
