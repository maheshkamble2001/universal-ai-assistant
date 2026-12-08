import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { AI_UTILITY_SCOPES } from "../domain/utilityCatalog.js";
import { createAIUtilityController } from "./createAIUtilityController.js";

export function createAdminAIUtilityRouter({ authenticate, utilityService } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const masterAdmin = createMasterAdminMiddleware();
  const controller = createAIUtilityController({ utilityService, scope: AI_UTILITY_SCOPES.ADMIN });
  router.get("/catalog", authenticate, masterAdmin, controller.catalog);
  router.post("/execute", authenticate, masterAdmin, controller.execute);
  return router;
}
