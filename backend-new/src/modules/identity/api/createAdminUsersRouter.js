import { Router } from "express";
import { createPermissionMiddleware } from "../../authorization/api/createPermissionMiddleware.js";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";

export function createAdminUsersRouter({ authenticate, authorizationService, identityController } = {}) {
  if (typeof authenticate !== "function" || !authorizationService ||
      typeof identityController?.getAdminDashboard !== "function" ||
      typeof identityController?.listAdminUsers !== "function" ||
      typeof identityController?.updateAdminUser !== "function" ||
      typeof identityController?.setAdminUserStatus !== "function") {
    throw new TypeError("Authentication, authorization and complete identity controller dependencies are required.");
  }
  const router = Router();
  const requireMasterAdmin = createMasterAdminMiddleware();
  const requirePermission = createPermissionMiddleware({ authorizationService });

  router.get("/dashboard", authenticate, requireMasterAdmin, identityController.getAdminDashboard);
  router.get("/users", authenticate, requireMasterAdmin, requirePermission("users.read"), identityController.listAdminUsers);
  router.patch("/users/:userId", authenticate, requireMasterAdmin, requirePermission("users.update"), identityController.updateAdminUser);
  router.patch("/users/:userId/status", authenticate, requireMasterAdmin, requirePermission("users.update"), identityController.setAdminUserStatus);
  return router;
}
