import { Router } from "express";

function sendError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({ success: false, code: error?.code || "TASK_QUEUE_FAILED", message: status < 500 ? error.message : "Unable to update the task execution queue." });
}

export function createTaskExecutionQueueRouter({ service } = {}) {
  if (!service) throw new TypeError("Task execution queue service is required.");
  const router = Router();
  router.get("/execution-queue", async (req, res) => {
    try {
      const result = await service.list({ ownerUserId: req.auth?.userId, collectionId: req.query.collectionId || null, status: req.query.status || "ALL", page: req.query.page, limit: req.query.limit });
      return res.status(200).json({ success: true, data: result.rows, counts: result.counts, pagination: result.pagination });
    } catch (error) {
      return sendError(res, error);
    }
  });
  router.post("/tasks/:taskId/queue-action", async (req, res) => {
    try {
      const data = await service.act({ taskId: req.params.taskId, ownerUserId: req.auth?.userId, action: req.body?.action, note: req.body?.note });
      return res.status(200).json({ success: true, message: "Execution queue updated.", data });
    } catch (error) {
      return sendError(res, error);
    }
  });
  return router;
}
