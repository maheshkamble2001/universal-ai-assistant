import { Router } from "express";

function sendError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({
    success: false,
    code: error?.code || "TASK_RESOURCE_ASSIGNMENT_FAILED",
    message: status < 500 ? error.message : "Task resource assignment request failed.",
  });
}

export function createTaskResourceAssignmentRouter({ service } = {}) {
  if (!service) throw new TypeError("Task resource assignment service is required.");
  const router = Router();

  router.get("/ai-resource-options", async (_req, res) => {
    try { return res.json({ success: true, data: await service.listAvailableAIModels() }); }
    catch (error) { return sendError(res, error); }
  });

  router.get("/tasks/:taskId/resources", async (req, res) => {
    try {
      const data = await service.list({ ownerUserId: req.auth?.userId, taskId: req.params.taskId });
      return res.json({ success: true, data });
    } catch (error) { return sendError(res, error); }
  });

  router.post("/tasks/:taskId/resources", async (req, res) => {
    try {
      const data = await service.create({ ownerUserId: req.auth?.userId, taskId: req.params.taskId, input: req.body || {} });
      return res.status(201).json({ success: true, data });
    } catch (error) { return sendError(res, error); }
  });

  router.patch("/tasks/:taskId/resources/:assignmentId/configuration", async (req, res) => {
    try {
      const data = await service.updateConfiguration({
        ownerUserId: req.auth?.userId, taskId: req.params.taskId,
        assignmentId: req.params.assignmentId, configuration: req.body?.configuration,
      });
      return res.json({ success: true, message: "Task resource configuration saved.", data });
    } catch (error) { return sendError(res, error); }
  });

  router.delete("/tasks/:taskId/resources/:assignmentId", async (req, res) => {
    try {
      const data = await service.archive({ ownerUserId: req.auth?.userId, taskId: req.params.taskId, assignmentId: req.params.assignmentId });
      return res.json({ success: true, message: "Task resource assignment archived.", data });
    } catch (error) { return sendError(res, error); }
  });

  return router;
}
