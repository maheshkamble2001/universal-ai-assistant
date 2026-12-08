import { Router } from "express";
import { createGeminiTtsController } from "./createGeminiTtsController.js";
import { createGeminiTtsService } from "../application/createGeminiTtsService.js";

export function createGeminiTtsRouter({ authenticate, ttsService = createGeminiTtsService() } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createGeminiTtsController({ ttsService });
  router.get("/status", authenticate, controller.status);
  router.post("/synthesize", authenticate, controller.synthesize);
  router.post("/test", authenticate, controller.testConnection);
  return router;
}
