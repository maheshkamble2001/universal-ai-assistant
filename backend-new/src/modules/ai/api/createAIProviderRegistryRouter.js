import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { createAIProviderRegistryController } from "./createAIProviderRegistryController.js";
import { createDefaultAIProviderRegistry } from "../infrastructure/createDefaultAIProviderRegistry.js";

export function createAIProviderRegistryRouter({
  authenticate,
  registry = createDefaultAIProviderRegistry(),
  managedModels = null,
} = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const masterAdmin = createMasterAdminMiddleware();
  const controller = createAIProviderRegistryController({ registry, managedModels });

  router.use(authenticate, masterAdmin);
  router.get("/", controller.listProviders);
  router.get("/models", controller.listModels);
  router.get("/:providerId/models/:modelKey", controller.getModel);
  router.post("/:providerId/models/:modelKey/test", controller.testModel);
  return router;
}
