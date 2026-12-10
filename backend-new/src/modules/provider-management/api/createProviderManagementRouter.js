import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { createProviderManagementController } from "./createProviderManagementController.js";

export function createProviderManagementRouter({ authenticate } = {}) {
  if (typeof authenticate !== "function") {
    throw new TypeError("Authentication middleware is required.");
  }

  const router = Router();
  const controller = createProviderManagementController();
  router.use(authenticate, createMasterAdminMiddleware());
  router.get("/modules", controller.listModules);
  router.get("/modules/:moduleId", controller.getModule);
  return router;
}
