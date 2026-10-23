import { hasPermission } from "../models/permissionModel.js";

export function requirePermission(permissionName) {
  return function (req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    try {
      const permission = hasPermission(
        req.user.roleId,
        permissionName
      );

      if (!permission) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to perform this action.",
        });
      }

      // MASTER_ADMIN role साठी अतिरिक्त सुरक्षा तपासणी
      if (
        permission.role_name === "MASTER_ADMIN" &&
        req.user.isMasterAdmin !== true
      ) {
        return res.status(403).json({
          success: false,
          message: "Master Admin privileges are required.",
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}