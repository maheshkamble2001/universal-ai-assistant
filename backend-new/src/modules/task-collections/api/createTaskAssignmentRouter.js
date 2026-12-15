import { Router } from "express";
import { createTaskAssignmentController } from "./createTaskAssignmentController.js";
export function createTaskAssignmentRouter({ service } = {}) {
  const controller = createTaskAssignmentController({ service });
  const router = Router();
  router.get("/:collectionId/tasks/:taskId/assignments", controller.list);
  router.post("/:collectionId/tasks/:taskId/assignments", controller.create);
  router.delete("/:collectionId/tasks/:taskId/assignments/:assignmentId", controller.archive);
  return router;
}
