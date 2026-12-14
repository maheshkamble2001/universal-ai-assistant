import { Router } from "express";
import rateLimit from "express-rate-limit";
import { createMainAIController } from "./createMainAIController.js";
import { createMainAIService } from "../application/createMainAIService.js";

export function createMainAIRouter({ authenticate, mainAIService = createMainAIService(), chatAIUtilityService = null, progressService = null, chatDataService = null, activityService = null, serverStorageRoot = null, providerManager = null } = {}) {
  if (typeof authenticate !== "function") {
    throw new TypeError("Authentication middleware is required.");
  }

  const router = Router();
  const chatLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "CHAT_RATE_LIMITED", message: "Too many chat requests. Please try again later." } });
  const controller = createMainAIController({ mainAIService, chatAIUtilityService, progressService, chatDataService, activityService, serverStorageRoot, providerManager });

  // Keep the profile endpoint available under the primary /ai router as well.
  // This is a defensive fallback when the optional Chat Data router cannot mount.
  router.get("/profiles", authenticate, async (req, res) => {
    if (!chatDataService) {
      return res.status(503).json({
        success: false,
        code: "CHAT_DATA_UNAVAILABLE",
        message: "AI Profiles are temporarily unavailable because Chat Data is not initialized.",
      });
    }
    try {
      const data = await chatDataService.listProfiles(req.auth?.userId);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode);
      return res.status(status >= 400 && status <= 599 ? status : 500).json({
        success: false,
        code: error?.code || "CHAT_PROFILES_REQUEST_FAILED",
        message: error?.message || "AI Profiles could not be loaded.",
      });
    }
  });

  router.get("/status", authenticate, controller.status);
  router.get("/progress/:progressId", authenticate, controller.progress);
  router.post("/chat", chatLimiter, authenticate, controller.chat);
  return router;
}
