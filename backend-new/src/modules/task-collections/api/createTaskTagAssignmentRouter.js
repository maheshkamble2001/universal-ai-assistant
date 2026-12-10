import { Router } from "express";
import { createTaskTagAssignmentController } from "./createTaskTagAssignmentController.js";

export function createTaskTagAssignmentRouter({ authenticate, service } = {}) {
  if (authenticate !== undefined && typeof authenticate !== "function") throw new TypeError("Authentication middleware must be a function when provided.");
  const controller = createTaskTagAssignmentController({ service });
  const router = Router();
  if (authenticate) router.use(authenticate);
  router.get("/:collectionId/tasks/:taskId/tags", controller.list);
  router.post("/:collectionId/tasks/:taskId/tags/:tagId", controller.assign);
  router.delete("/:collectionId/tasks/:taskId/tags/:tagId", controller.unassign);
  return router;
}
