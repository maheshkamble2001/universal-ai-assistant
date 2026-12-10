import { Router } from "express";
import { createPermissionMiddleware } from "../../authorization/api/createPermissionMiddleware.js";
import { createWorkspaceController } from "./createWorkspaceController.js";
export function createWorkspaceRouter({ authenticate, authorizationService, workspaceService } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("An authentication middleware is required.");
  const requirePermission = createPermissionMiddleware({ authorizationService });
  const controller = createWorkspaceController({ workspaceService });
  const router = Router();
  router.get("/", authenticate, requirePermission("workspaces.manage"), controller.list);
  router.post("/", authenticate, requirePermission("workspaces.manage"), controller.create);
  return router;
}
