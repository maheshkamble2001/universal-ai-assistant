
import {
  UnauthorizedError,
  ForbiddenError,
} from "../core/errors/AppError.js";

/**
 * Allows access to users with specified roles.
 *
 * Example:
 * requireRole("MASTER_ADMIN")
 * requireRole("MASTER_ADMIN", "USER")
 */
export function requireRole(...allowedRoles) {
  const roleMap = {
    1: "MASTER_ADMIN",
    2: "USER",
  };

  return function (req, res, next) {
    if (!req.user) {
      return next(
        new UnauthorizedError("Authentication required.")
      );
    }

    const currentRole = roleMap[req.user.roleId];

    if (!currentRole || !allowedRoles.includes(currentRole)) {
      return next(
        new ForbiddenError("You do not have the required role.")
      );
    }

    if (
      currentRole === "MASTER_ADMIN" &&
      req.user.isMasterAdmin !== true
    ) {
      return next(
        new ForbiddenError("Master Admin privileges are required.")
      );
    }

    return next();
  };
}

export default requireRole;
