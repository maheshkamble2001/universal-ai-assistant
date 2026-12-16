import { Router } from "express";
import { createTaskClassificationLinkController } from "./createTaskClassificationLinkController.js";
export function createTaskClassificationLinkRouter({ service } = {}) {
  const controller = createTaskClassificationLinkController({ service });
  const router = Router();
  router.get("/tasks/:taskId/classifications", controller.list);
  router.post("/tasks/:taskId/classifications", controller.create);
  router.patch("/tasks/:taskId/classifications/:linkId", controller.updateRelationship);
  router.delete("/tasks/:taskId/classifications/:linkId", controller.archive);
  router.get("/:collectionId/tasks/:taskId/classifications", controller.list);
  router.post("/:collectionId/tasks/:taskId/classifications", controller.create);
  router.patch("/:collectionId/tasks/:taskId/classifications/:linkId", controller.updateRelationship);
  router.delete("/:collectionId/tasks/:taskId/classifications/:linkId", controller.archive);
  return router;
}
