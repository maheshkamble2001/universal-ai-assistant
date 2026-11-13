
import { hasPermission } from "../models/permissionModel.js";
import {
  UnauthorizedError,
  ForbiddenError,
} from "../core/errors/AppError.js";

/**
 * Checks whether the authenticated user has a specific permission.
 *
 * Authentication middleware must run before this middleware.
 *
 * @param {string} permissionName
 * @returns {Function}
 */
export function requirePermission(permissionName) {
  if (
    typeof permissionName !== "string" ||
    !permissionName.trim()
  ) {
    throw new TypeError("A valid permission name is required.");
  }

  return async function (req, res, next) {
    try {
      if (!req.user) {
        throw new UnauthorizedError("Authentication required.");
      }

      const permission = await hasPermission(
        req.user.roleId,
        permissionName.trim()
      );

      if (!permission) {
        throw new ForbiddenError(
          "You do not have permission to perform this action."
        );
      }

      // Additional Master Admin verification
      if (
        permission.role_name === "MASTER_ADMIN" &&
        req.user.isMasterAdmin !== true
      ) {
        throw new ForbiddenError(
          "Master Admin privileges are required."
        );
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export default requirePermission;
