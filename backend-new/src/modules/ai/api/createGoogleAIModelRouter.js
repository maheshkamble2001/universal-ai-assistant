import { Router } from "express";
import { createGoogleAIModelController } from "./createGoogleAIModelController.js";
import { createGoogleAIModelRegistry } from "../application/googleAIModelRegistry.js";

export function createGoogleAIModelRouter({ authenticate, registry = createGoogleAIModelRegistry() } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createGoogleAIModelController({ registry });
  router.get("/", authenticate, controller.list);
  router.get("/:modelKey/status", authenticate, controller.status);
  router.post("/:modelKey/test", authenticate, controller.test);
  router.post("/:modelKey/generate", authenticate, controller.generate);
  router.post("/:modelKey/speech", authenticate, controller.speech);
  router.post("/:modelKey/embeddings", authenticate, controller.embeddings);\n  router.post("/:modelKey/live/handshake", authenticate, controller.liveHandshake);\n  router.post("/:modelKey/music/handshake", authenticate, controller.musicHandshake);
  return router;
}
