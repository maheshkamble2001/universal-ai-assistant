export function createPermissionMiddleware({ authorizationService } = {}) {
  if (!authorizationService || typeof authorizationService.hasPermission !== "function") throw new TypeError("An authorization service is required.");
  return function requirePermission(permissionName) {
    if (typeof permissionName !== "string" || !permissionName.trim()) throw new TypeError("A permission name is required.");
    return async function permissionGuard(req, res, next) {
      try {
        if (!req.auth) return res.status(401).json({ success: false, message: "Authentication is required." });
        const allowed = await authorizationService.hasPermission(req.auth, permissionName.trim());
        if (!allowed) return res.status(403).json({ success: false, message: "You do not have permission to perform this action." });
        return next();
      } catch (error) { return next(error); }
    };
  };
}
