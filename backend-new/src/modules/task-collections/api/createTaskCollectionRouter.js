import { Router } from "express";
import { createTaskCollectionController } from "./createTaskCollectionController.js";

export function createTaskCollectionRouter({ authenticate, service } = {}) {
  if (authenticate !== undefined && typeof authenticate !== "function") throw new TypeError("Authentication middleware must be a function when provided.");
  const controller = createTaskCollectionController({ service });
  const router = Router();
  if (authenticate) router.use(authenticate);
  router.get("/", controller.list);
  router.post("/", controller.create);
  router.get("/:id", controller.get);
  router.patch("/:id", controller.update);
  router.delete("/:id", controller.archive);
  return router;
}
