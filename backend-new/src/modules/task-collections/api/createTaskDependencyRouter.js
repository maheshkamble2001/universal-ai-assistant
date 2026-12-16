import { Router } from "express";
import { createTaskDependencyController } from "./createTaskDependencyController.js";
export function createTaskDependencyRouter({ service } = {}) {
  const controller = createTaskDependencyController({ service });
  const router = Router();
  router.get("/dependency-graph", controller.graph);
  // Collection-free routes support independent tasks and cross-collection relationships.
  router.get("/tasks/:taskId/dependencies", controller.list);
  router.post("/tasks/:taskId/dependencies", controller.create);
  router.delete("/tasks/:taskId/dependencies/:dependencyId", controller.archive);
  // Backward-compatible collection-scoped routes.
  router.get("/:collectionId/tasks/:taskId/dependencies", controller.list);
  router.post("/:collectionId/tasks/:taskId/dependencies", controller.create);
  router.delete("/:collectionId/tasks/:taskId/dependencies/:dependencyId", controller.archive);
  return router;
}
