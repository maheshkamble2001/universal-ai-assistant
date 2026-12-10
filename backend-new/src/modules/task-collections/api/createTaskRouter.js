import { Router } from "express";
import { createTaskController } from "./createTaskController.js";

export function createTaskRouter({ authenticate, service } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("An authentication middleware is required.");
  const controller = createTaskController({ service });
  const router = Router();
  router.use(authenticate);
  router.get("/:collectionId/tasks", controller.list);
  router.post("/:collectionId/tasks", controller.create);
  router.get("/:collectionId/tasks/:taskId", controller.get);
  router.patch("/:collectionId/tasks/:taskId", controller.update);
  router.delete("/:collectionId/tasks/:taskId", controller.archive);
  return router;
}
