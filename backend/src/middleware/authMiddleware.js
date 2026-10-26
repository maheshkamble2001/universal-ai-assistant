
import { verifyAccessToken } from "../utils/jwt.js";
import db from "../config/database.js";

export const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required.",
      });
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required.",
      });
    }

    const decoded = verifyAccessToken(token);

    if (!decoded?.sub || !decoded?.sid) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    const userId = Number(decoded.sub);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    const session = db.prepare(`
      SELECT
        s.id AS session_id,
        s.user_id,
        s.is_active AS session_is_active,
        s.expires_at,
        u.full_name,
        u.email,
        u.role_id,
        u.is_master_admin,
        u.is_active AS user_is_active
      FROM auth_sessions s
      INNER JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.user_id = ?
      LIMIT 1
    `).get(decoded.sid, userId);

    if (!session || session.session_is_active !== 1) {
      return res.status(401).json({
        success: false,
        message: "Session is invalid or has been revoked. Please log in again.",
      });
    }

    if (session.user_is_active !== 1) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive.",
      });
    }

    const expiresAt = Date.parse(session.expires_at);

    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      db.prepare(`
        UPDATE auth_sessions
        SET is_active = 0,
            revoked_at = CURRENT_TIMESTAMP
        WHERE id = ? AND is_active = 1
      `).run(session.session_id);

      return res.status(401).json({
        success: false,
        message: "Session has expired. Please log in again.",
      });
    }

    req.user = {
      id: session.user_id,
      userId: session.user_id,
      name: session.full_name,
      email: session.email,
      roleId: session.role_id,
      isMasterAdmin: session.is_master_admin === 1,
      sessionId: session.session_id,
    };

    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token.",
      });
    }

    console.error("Authentication middleware error:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred during authentication.",
    });
  }
};

export default authMiddleware;
