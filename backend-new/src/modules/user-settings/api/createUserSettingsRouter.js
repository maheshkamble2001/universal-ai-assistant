import { Router } from "express";
import { createUserSettingsController } from "./createUserSettingsController.js";

export function createUserSettingsRouter({ authenticate, userSettingsService } = {}) {
  if (typeof authenticate !== "function" || !userSettingsService) {
    throw new TypeError("User settings router dependencies are required.");
  }

  const router = Router();
  const controller = createUserSettingsController({ userSettingsService });

  router.get("/", authenticate, controller.get);
  router.patch("/", authenticate, controller.update);
  router.get("/history", authenticate, controller.history);

  return router;
}
