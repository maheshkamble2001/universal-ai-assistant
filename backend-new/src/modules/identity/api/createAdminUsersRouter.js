import { Router } from "express";
import { createPermissionMiddleware } from "../../authorization/api/createPermissionMiddleware.js";

export function createAdminUsersRouter({ authenticate, authorizationService, identityController } = {}) {
  if (typeof authenticate !== "function" || !authorizationService || typeof identityController?.listAdminUsers !== "function") {
    throw new TypeError("Authentication, authorization and identity controller dependencies are required.");
  }
  const router = Router();
  const requirePermission = createPermissionMiddleware({ authorizationService });
  router.get("/users", authenticate, requirePermission("users.read"), identityController.listAdminUsers);
  return router;
}
