import { Router } from "express";
import { createTaskCollectionController } from "./createTaskCollectionController.js";

export function createTaskCollectionRouter({ authenticate, service } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("An authentication middleware is required.");
  const controller = createTaskCollectionController({ service });
  const router = Router();
  router.use(authenticate);
  router.get("/", controller.list);
  router.post("/", controller.create);
  router.get("/:id", controller.get);
  router.patch("/:id", controller.update);
  router.delete("/:id", controller.archive);
  return router;
}
