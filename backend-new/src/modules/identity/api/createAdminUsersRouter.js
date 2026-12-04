import { Router } from "express";
import { createPermissionMiddleware } from "../../authorization/api/createPermissionMiddleware.js";
import { requireMasterAdmin } from "../../authorization/domain/rolePolicy.js";

export function createAdminUsersRouter({ authenticate, authorizationService, identityController } = {}) {
  if (typeof authenticate !== "function" || !authorizationService || typeof identityController?.listAdminUsers !== "function") {
    throw new TypeError("Authentication, authorization and identity controller dependencies are required.");
  }
  const router = Router();
  const requirePermission = createPermissionMiddleware({ authorizationService });
  router.get("/users", authenticate, (req, res, next) => {
    if (!requireMasterAdmin(req.auth)) return res.status(403).json({ success: false, message: "Master Admin privileges are required." });
    return next();
  }, requirePermission("users.read"), identityController.listAdminUsers);
  return router;
}
