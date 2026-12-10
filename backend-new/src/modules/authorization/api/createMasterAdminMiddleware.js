import { requireMasterAdmin } from "../domain/rolePolicy.js";

export function createMasterAdminMiddleware() {
  return function masterAdminGuard(req, res, next) {
    if (!req.auth) {
      return res.status(401).json({ success: false, message: "Authentication is required." });
    }
    if (!requireMasterAdmin(req.auth)) {
      return res.status(403).json({ success: false, message: "Master Admin privileges are required." });
    }
    return next();
  };
}
