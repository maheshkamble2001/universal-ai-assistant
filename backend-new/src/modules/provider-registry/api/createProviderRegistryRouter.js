import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { createProviderRegistryController } from "./createProviderRegistryController.js";

export function createProviderRegistryRouter({ authenticate, models, mainAIService, runtimeRegistry = null, managedModels = null } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createProviderRegistryController({ models, mainAIService, runtimeRegistry, managedModels });
  router.use(authenticate, createMasterAdminMiddleware());
  router.get("/", controller.list);
  router.get("/:providerId", controller.get);
  router.post("/", controller.create);
  router.patch("/:providerId", controller.update);
  router.post("/:providerId/register-managed", controller.registerManaged);
  router.post("/regenerate/preview", controller.generatePreview);
  router.post("/regenerate/:previewId/apply", controller.applyPreview);
  return router;
}
