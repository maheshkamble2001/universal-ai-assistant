import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { createPromptProviderSetupController } from "./createPromptProviderSetupController.js";

export function createPromptProviderSetupRouter({ authenticate } = {}) {
  if (typeof authenticate !== "function") {
    throw new TypeError("Authentication middleware is required.");
  }

  const router = Router();
  const masterAdmin = createMasterAdminMiddleware();
  const controller = createPromptProviderSetupController();

  router.get("/setups", authenticate, masterAdmin, controller.list);
  router.get("/models", authenticate, masterAdmin, controller.listModels);
  router.post("/setups/scan", authenticate, masterAdmin, controller.scan);

  return router;
}
