import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { AI_UTILITY_SCOPES } from "../domain/utilityCatalog.js";
import { createAIUtilityController } from "./createAIUtilityController.js";

export function createAdminAIUtilityRouter({ authenticate, utilityService, logger = null } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const masterAdmin = createMasterAdminMiddleware();
  const controller = createAIUtilityController({
    utilityService,
    scope: AI_UTILITY_SCOPES.ADMIN,
    onExecuted: ({ req, data }) => logger?.info?.("admin.ai_utility.executed", {
      actorUserId: req.auth?.userId ?? null,
      utilityKey: data.utility.key,
      provider: data.result.provider,
      model: data.result.model,
      requestId: req.requestId ?? null,
    }),
    onFailed: ({ req, error }) => logger?.warn?.("admin.ai_utility.failed", {
      actorUserId: req.auth?.userId ?? null,
      utilityKey: typeof req.body?.utilityKey === "string" ? req.body.utilityKey : null,
      errorCode: error?.code ?? "AI_UTILITY_FAILED",
      requestId: req.requestId ?? null,
    }),
  });
  router.get("/catalog", authenticate, masterAdmin, controller.catalog);
  router.post("/execute", authenticate, masterAdmin, controller.execute);
  return router;
}
