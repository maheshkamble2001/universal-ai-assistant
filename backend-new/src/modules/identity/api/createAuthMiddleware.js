import { hasValidCsrfToken, readAuthCookie } from "../infrastructure/authCookie.js";

export function createAuthMiddleware({
  tokenService,
  sessionStore,
  sessionRepository,
  isProduction = process.env.NODE_ENV === "production",
} = {}) {
  if (
    !tokenService ||
    typeof tokenService.verify !== "function" ||
    !sessionStore ||
    typeof sessionStore.get !== "function" ||
    !sessionRepository ||
    typeof sessionRepository.findActive !== "function"
  ) {
    throw new TypeError("Token service, Redis session store and session repository are required.");
  }

  return async function authenticate(req, res, next) {
    const cookieToken = readAuthCookie(req, { isProduction });
    const header = String(req?.headers?.authorization || "");
    const match = /^Bearer\\s+(.+)$/i.exec(header);
    const usesCookieAuthentication = !match && Boolean(cookieToken);
    const token = match ? match[1] : cookieToken;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication is required.",
        code: "AUTHENTICATION_REQUIRED",
      });
    }

    if (
      usesCookieAuthentication &&
      !["GET", "HEAD", "OPTIONS"].includes(String(req?.method || "GET").toUpperCase()) &&
      !hasValidCsrfToken(req, { isProduction })
    ) {
      return res.status(403).json({
        success: false,
        message: "A valid CSRF token is required for cookie-authenticated requests.",
        code: "CSRF_VALIDATION_FAILED",
      });
    }

    try {
      const claims = tokenService.verify(token);
      if (!claims?.sub || !claims?.sid) throw new Error("Invalid token claims.");

      const session = await sessionStore.get(claims.sid);
      const redisExpiry = Date.parse(session?.expiresAt);
      if (
        !session ||
        String(session.userId) !== String(claims.sub) ||
        !Number.isFinite(redisExpiry) ||
        redisExpiry <= Date.now()
      ) {
        return res.status(401).json({
          success: false,
          message: "Session is invalid or expired.",
          code: "SESSION_INVALID_OR_EXPIRED",
        });
      }

      const persisted = await sessionRepository.findActive(claims.sid, Number(claims.sub));
      const databaseExpiry = Date.parse(persisted?.expires_at);
      if (!persisted || !Number.isFinite(databaseExpiry) || databaseExpiry <= Date.now()) {
        return res.status(401).json({
          success: false,
          message: "Session is invalid or expired.",
        });
      }

      const roleId = Number(claims.roleId);
      if (!Number.isSafeInteger(roleId) || roleId <= 0) {
        return res.status(401).json({
          success: false,
          message: "Invalid or expired access token.",
          code: "INVALID_OR_EXPIRED_TOKEN",
        });
      }

      req.auth = {
        userId: Number(claims.sub),
        sessionId: claims.sid,
        roleId,
        isMasterAdmin: claims.isMasterAdmin === true,
      };
      return next();
    } catch (error) {
      if (
        error?.name === "JsonWebTokenError" ||
        error?.name === "TokenExpiredError" ||
        error?.name === "NotBeforeError"
      ) {
        return res.status(401).json({
          success: false,
          message: "Invalid or expired access token.",
        });
      }
      return next(error);
    }
  };
}
