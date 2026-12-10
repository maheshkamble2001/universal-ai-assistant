import { verifyAccessToken } from "../utils/jwt.js";
import { getApplicationModels } from "../database/models/applicationModels.js";

import {
  AppError,
  UnauthorizedError,
  ForbiddenError,
} from "../core/errors/AppError.js";

export const authMiddleware = async (req, res, next) => {
  try {
    // 1. Validate Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Authentication token is required.");
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
      throw new UnauthorizedError("Authentication token is required.");
    }

    // 2. Verify JWT
    let decoded;

    try {
      decoded = verifyAccessToken(token);
    } catch (error) {
      if (
        ["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(
          error.name,
        )
      ) {
        throw new UnauthorizedError("Invalid or expired authentication token.");
      }

      throw error;
    }

    // 3. Validate token payload
    if (!decoded?.sub || !decoded?.sid) {
      throw new UnauthorizedError("Invalid authentication token.");
    }

    const userId = Number(decoded.sub);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      throw new UnauthorizedError("Invalid authentication token.");
    }

    // 4. Find session and associated user in one query
    const { AuthSession, User } = getApplicationModels().neon;
    const session = await AuthSession.findOne({
      where: {
        id: decoded.sid,
        user_id: userId,
      },
      attributes: ["id", "user_id", "is_active", "expires_at"],
      include: [
        {
          model: User,
          as: "user",
          required: true,
          attributes: [
            "id",
            "full_name",
            "email",
            "role_id",
            "is_master_admin",
            "is_active",
          ],
        },
      ],
    });

    if (!session || session.is_active !== 1) {
      throw new UnauthorizedError(
        "Session is invalid or has been revoked. Please log in again.",
      );
    }

    const user = session.user;

    if (user.is_active !== 1) {
      throw new ForbiddenError("Your account is inactive.");
    }
    
    // 6. Check session expiry
    const expiresAt = Date.parse(session.expires_at);

    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      await AuthSession.update(
        {
          is_active: 0,
          revoked_at: new Date().toISOString(),
        },
        {
          where: {
            id: session.id,
            is_active: 1,
          },
        },
      );

      throw new UnauthorizedError("Session has expired. Please log in again.");
    }

    // 7. Attach authenticated user to request
    req.user = {
      id: user.id,
      userId: user.id,
      name: user.full_name,
      email: user.email,
      roleId: user.role_id,
      isMasterAdmin: user.is_master_admin === 1,
      sessionId: session.id,
    };

    return next();
  } catch (error) {
    if (
      error instanceof UnauthorizedError ||
      error instanceof ForbiddenError ||
      error instanceof AppError
    ) {
      return next(error);
    }

    console.error("Authentication middleware error:", {
      name: error?.name,
      message: error?.message,
    });

    return next(
      new AppError(
        "An error occurred during authentication.",
        500,
        "AUTHENTICATION_ERROR",
      ),
    );
  }
};

export default authMiddleware;
