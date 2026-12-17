import { Router } from "express";
import { requireMasterAdmin } from "../../authorization/domain/rolePolicy.js";

export function createWorkflowManagementRouter({ authenticate, service } = {}) {
  if (typeof authenticate !== "function" || !service) throw new TypeError("Authentication and workflow service are required.");
  const router = Router();
  router.use(authenticate);
  router.use((req, res, next) => requireMasterAdmin(req.auth)
    ? next()
    : res.status(403).json({ success: false, message: "Master Admin privileges are required." }));

  router.post("/sync", async (req, res) => {
    try {
      const result = await service.syncRegistry(req.body?.entries, req.auth);
      return res.status(200).json({ success: true, message: "Workflow registry synchronized without overwriting existing definitions.", data: result });
    } catch (error) { return sendError(res, error); }
  });
  router.get("/", async (_req, res) => {
    try { return res.status(200).json({ success: true, data: await service.list() }); }
    catch (error) { return sendError(res, error); }
  });
  router.get("/:id/versions", async (req, res) => {
    try { return res.status(200).json({ success: true, data: await service.history(req.params.id) }); }
    catch (error) { return sendError(res, error); }
  });
  router.post("/:id/versions", async (req, res) => {
    const definition = req.body?.definition;
    const changeSummary = String(req.body?.changeSummary || "").trim();
    if (!definition || typeof definition !== "object" || Array.isArray(definition) || !changeSummary) {
      return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "definition object and changeSummary are required." });
    }
    try {
      const data = await service.createDraft(req.params.id, { definition, changeSummary }, req.auth);
      return res.status(201).json({ success: true, message: "Workflow draft version created. It is not active until approved.", data });
    } catch (error) { return sendError(res, error); }
  });
  router.post("/:id/versions/:versionId/approve", async (req, res) => {
    try {
      const data = await service.approve(req.params.id, req.params.versionId, req.auth);
      return res.status(200).json({ success: true, message: "Workflow version approved and set as active.", data });
    } catch (error) { return sendError(res, error); }
  });
  return router;
}

function sendError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({
    success: false,
    code: error?.code || "WORKFLOW_MANAGEMENT_ERROR",
    message: status >= 500 ? "Workflow management is temporarily unavailable." : error.message,
  });
}
