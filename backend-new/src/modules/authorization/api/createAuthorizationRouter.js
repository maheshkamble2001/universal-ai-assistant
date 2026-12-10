import { Router } from "express";
import { createAuthorizationController } from "./createAuthorizationController.js";
import { createMasterAdminMiddleware } from "./createMasterAdminMiddleware.js";

export function createAuthorizationRouter({ authorizationService, authenticate } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("An authentication middleware is required.");
  const router = Router();
  const controller = createAuthorizationController({ authorizationService });
  const requireMasterAdmin = createMasterAdminMiddleware();

  router.get("/menus", authenticate, controller.menus);
  router.get("/roles", authenticate, requireMasterAdmin, controller.listRoles);
  router.get("/roles/:roleId", authenticate, requireMasterAdmin, controller.getRole);
  router.post("/roles", authenticate, requireMasterAdmin, controller.createRole);
  router.patch("/roles/:roleId", authenticate, requireMasterAdmin, controller.updateRole);
  router.delete("/roles/:roleId", authenticate, requireMasterAdmin, controller.deleteRole);
  router.get("/permissions", authenticate, requireMasterAdmin, controller.listPermissions);
  router.post("/permissions", authenticate, requireMasterAdmin, controller.createPermission);
  router.patch("/permissions/:permissionId", authenticate, requireMasterAdmin, controller.updatePermission);
  router.delete("/permissions/:permissionId", authenticate, requireMasterAdmin, controller.deletePermission);
  router.get("/permission-matrix", authenticate, requireMasterAdmin, controller.permissionMatrix);
  router.patch("/users/:userId/role", authenticate, requireMasterAdmin, controller.assignUserRole);
  router.get("/roles/:roleId/permissions", authenticate, requireMasterAdmin, controller.listRolePermissions);
  router.put("/roles/:roleId/permissions", authenticate, requireMasterAdmin, controller.assignRolePermissions);
  return router;
}
