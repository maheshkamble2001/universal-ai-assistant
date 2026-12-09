import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { createManagedAIModelsController } from "./createManagedAIModelsController.js";

export function createManagedAIModelsRouter({ authenticate, models } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createManagedAIModelsController({ models });
  router.use(authenticate, createMasterAdminMiddleware());
  router.get("/providers", controller.listProviders);
  router.post("/providers", controller.createProvider);
  router.patch("/providers/:providerId", controller.updateProvider);
  router.get("/", controller.listModels);
  router.post("/", controller.createModel);
  router.patch("/:modelId", controller.updateModel);
  router.patch("/:modelId/enabled", controller.setModelEnabled);
  router.get("/:modelId/test-logs", controller.listTestLogs);
  return router;
}
