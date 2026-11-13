
import {
  UnauthorizedError,
  ForbiddenError,
} from "../core/errors/AppError.js";

/**
 * Allows access only to the Master Admin.
 *
 * Authentication middleware must run before this middleware.
 */
export function requireMasterAdmin(req, res, next) {
  if (!req.user) {
    return next(
      new UnauthorizedError("Authentication required.")
    );
  }

  if (req.user.isMasterAdmin !== true) {
    return next(
      new ForbiddenError("Master Admin access is required.")
    );
  }

  return next();
}

export default requireMasterAdmin;
