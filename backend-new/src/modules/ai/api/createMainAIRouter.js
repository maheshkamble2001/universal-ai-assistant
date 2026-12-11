import { Router } from "express";
import { createMainAIController } from "./createMainAIController.js";
import { createMainAIService } from "../application/createMainAIService.js";

export function createMainAIRouter({ authenticate, mainAIService = createMainAIService(), chatAIUtilityService = null, progressService = null, chatDataService = null } = {}) {
  if (typeof authenticate !== "function") {
    throw new TypeError("Authentication middleware is required.");
  }

  const router = Router();
  const controller = createMainAIController({ mainAIService, chatAIUtilityService, progressService, chatDataService });
  router.get("/status", authenticate, controller.status);
  router.get("/progress/:progressId", authenticate, controller.progress);
  router.post("/chat", authenticate, controller.chat);
  return router;
}
