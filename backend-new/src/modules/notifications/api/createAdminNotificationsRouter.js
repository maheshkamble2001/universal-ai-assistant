import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";

export function createAdminNotificationsRouter({ authenticate, controller } = {}) {
  if (typeof authenticate !== "function" || typeof controller?.list !== "function" ||
      typeof controller?.recoveryHistory !== "function" || typeof controller?.deliveryHealth !== "function" || typeof controller?.listPreferences !== "function" || typeof controller?.updatePreference !== "function") {
    throw new TypeError("Authentication and notification controller dependencies are required.");
  }
  const router = Router();
  const masterAdmin = createMasterAdminMiddleware();
  router.get("/delivery-health", authenticate, masterAdmin, controller.deliveryHealth);
  router.get("/preferences", authenticate, masterAdmin, controller.listPreferences);
  router.patch("/preferences/:notificationType", authenticate, masterAdmin, controller.updatePreference);
  router.get("/recovery-history", authenticate, masterAdmin, controller.recoveryHistory);
  router.get("/", authenticate, masterAdmin, controller.list);
  return router;
}
