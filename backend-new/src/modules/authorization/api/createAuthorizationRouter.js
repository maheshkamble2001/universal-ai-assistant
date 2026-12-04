import { Router } from "express";
import { createAuthorizationController } from "./createAuthorizationController.js";
export function createAuthorizationRouter({ authorizationService, authenticate } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("An authentication middleware is required.");
  const router = Router();
  const controller = createAuthorizationController({ authorizationService });
  router.get("/menus", authenticate, controller.menus);
  router.get("/roles", authenticate, controller.listRoles);
  router.post("/roles", authenticate, controller.createRole);
  router.patch("/roles/:roleId", authenticate, controller.updateRole);
  router.get("/permissions", authenticate, controller.listPermissions);
  router.post("/permissions", authenticate, controller.createPermission);
  router.get("/roles/:roleId/permissions", authenticate, controller.listRolePermissions);
  router.put("/roles/:roleId/permissions", authenticate, controller.assignRolePermissions);
  return router;
}
