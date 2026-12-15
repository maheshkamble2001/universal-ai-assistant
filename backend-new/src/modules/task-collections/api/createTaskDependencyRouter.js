import { Router } from "express";
import { createTaskDependencyController } from "./createTaskDependencyController.js";
export function createTaskDependencyRouter({ service } = {}) {
  const controller = createTaskDependencyController({ service });
  const router = Router();
  router.get("/:collectionId/tasks/:taskId/dependencies", controller.list);
  router.post("/:collectionId/tasks/:taskId/dependencies", controller.create);
  router.delete("/:collectionId/tasks/:taskId/dependencies/:dependencyId", controller.archive);
  return router;
}
