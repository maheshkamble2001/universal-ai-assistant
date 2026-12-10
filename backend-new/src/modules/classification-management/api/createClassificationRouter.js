import { Router } from "express";
import { createClassificationController } from "./createClassificationController.js";

export function createClassificationRouter({ authenticate, service } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createClassificationController({ service });
  router.use(authenticate);
  router.get("/:type", controller.list);
  router.post("/:type", controller.create);
  router.get("/:type/:id", controller.get);
  router.patch("/:type/:id", controller.update);
  router.delete("/:type/:id", controller.archive);
  return router;
}
