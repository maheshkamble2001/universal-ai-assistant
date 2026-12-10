import { Router } from "express";
import { createTaskTaxonomyController } from "./createTaskTaxonomyController.js";

export function createTaskTaxonomyRouter({ authenticate, service } = {}) {
  if (authenticate !== undefined && typeof authenticate !== "function") throw new TypeError("Authentication middleware must be a function when provided.");
  const controller = createTaskTaxonomyController({ service });
  const router = Router();
  if (authenticate) router.use(authenticate);
  router.get("/:collectionId/categories", controller.listCategories);
  router.post("/:collectionId/categories", controller.createCategory);
  router.patch("/:collectionId/categories/:categoryId", controller.updateCategory);
  router.delete("/:collectionId/categories/:categoryId", controller.archiveCategory);
  router.get("/:collectionId/categories/:categoryId/task-types", controller.listTaskTypes);
  router.post("/:collectionId/categories/:categoryId/task-types", controller.createTaskType);
  router.patch("/:collectionId/categories/:categoryId/task-types/:taskTypeId", controller.updateTaskType);
  router.delete("/:collectionId/categories/:categoryId/task-types/:taskTypeId", controller.archiveTaskType);
  return router;
}
