import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { createProviderIntelligenceController } from "./createProviderIntelligenceController.js";

export function createProviderIntelligenceRouter({ authenticate, intelligenceService } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createProviderIntelligenceController({ intelligenceService });
  router.use(authenticate, createMasterAdminMiddleware());
  router.get("/status", controller.status);
  router.post("/collect", controller.collect);
  return router;
}
