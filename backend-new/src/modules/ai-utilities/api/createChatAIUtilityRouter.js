import { Router } from "express";
import { AI_UTILITY_SCOPES } from "../domain/utilityCatalog.js";
import { createAIUtilityController } from "./createAIUtilityController.js";

export function createChatAIUtilityRouter({ authenticate, utilityService } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createAIUtilityController({ utilityService, scope: AI_UTILITY_SCOPES.CHAT });
  router.get("/catalog", authenticate, controller.catalog);
  router.post("/execute", authenticate, controller.execute);
  return router;
}
