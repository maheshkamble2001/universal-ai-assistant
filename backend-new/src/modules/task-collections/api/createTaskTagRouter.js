import { Router } from "express";
import { createTaskTagController } from "./createTaskTagController.js";

export function createTaskTagRouter({ authenticate, service } = {}) {
  if (authenticate !== undefined && typeof authenticate !== "function") {
    throw new TypeError("Authentication middleware must be a function when provided.");
  }
  const controller = createTaskTagController({ service });
  const router = Router();
  if (authenticate) router.use(authenticate);
  router.get("/:collectionId/tags", controller.list);
  router.post("/:collectionId/tags", controller.create);
  router.patch("/:collectionId/tags/:tagId", controller.update);
  router.delete("/:collectionId/tags/:tagId", controller.archive);
  return router;
}
