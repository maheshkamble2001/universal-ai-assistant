import { Router } from "express";
import { createTaskController } from "./createTaskController.js";

export function createTaskRouter({ authenticate, service } = {}) {
  if (authenticate !== undefined && typeof authenticate !== "function") throw new TypeError("Authentication middleware must be a function when provided.");
  const controller = createTaskController({ service });
  const router = Router();
  if (authenticate) router.use(authenticate);
  router.get("/tasks", controller.listAll);
  router.post("/tasks", controller.createIndependent);
  router.get("/tasks/:taskId", controller.getIndependent);
  router.patch("/tasks/:taskId", controller.updateIndependent);
  router.post("/tasks/:taskId/permanent-delete", controller.permanentlyDeleteIndependent);
  router.delete("/tasks/:taskId", controller.archiveIndependent);
  router.get("/:collectionId/tasks", controller.list);
  router.post("/:collectionId/tasks", controller.create);
  router.get("/:collectionId/tasks/:taskId", controller.get);
  router.patch("/:collectionId/tasks/:taskId", controller.update);
  router.delete("/:collectionId/tasks/:taskId", controller.archive);
  return router;
}
