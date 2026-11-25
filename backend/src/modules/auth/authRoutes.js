
import express from "express";
import rateLimit from "express-rate-limit";
import { register, login, logout } from "./authController.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import db from "../../config/database.js";
import { recordAuditEvent } from "../admin/services/auditLogService.js";
import { getSecurityLimit } from "../admin/services/adminSettingsService.js";

const router = express.Router();

const sessionManagementLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many session management requests. Please try again later." },
});


const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: () => getSecurityLimit("security.registration_attempt_limit", 5),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Please try again later.",
  },
});

router.post("/register", registrationLimiter, register);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: () => getSecurityLimit("security.login_attempt_limit", 5),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

router.post("/login", loginLimiter, login);

// Protected endpoint: returns the currently authenticated user
router.get("/me", authMiddleware, (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Authenticated user fetched successfully.",
    data: {
      user: req.user,
    },
  });
});

router.get("/sessions", sessionManagementLimiter, authMiddleware, (req, res, next) => {
  try {
    const sessions = db.prepare(`
      SELECT id, created_at, expires_at,
        CASE WHEN id = ? THEN 1 ELSE 0 END AS is_current
      FROM auth_sessions
      WHERE user_id = ? AND is_active = 1 AND expires_at > CURRENT_TIMESTAMP
      ORDER BY created_at DESC
      LIMIT 50
    `).all(req.user.sessionId, req.user.id);
    return res.status(200).json({ success: true, data: sessions });
  } catch (error) {
    return next(error);
  }
});

router.post("/sessions/revoke-others", sessionManagementLimiter, authMiddleware, (req, res, next) => {
  try {
    const result = db.transaction(() => {
      const revoked = db.prepare(`
        UPDATE auth_sessions
        SET is_active = 0, revoked_at = CURRENT_TIMESTAMP
        WHERE user_id = ? AND is_active = 1 AND id != ?
      `).run(req.user.id, req.user.sessionId);
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "USER_REVOKED_OTHER_SESSIONS",
        entityType: "AUTH_SESSION",
        metadata: { revokedCount: revoked.changes },
      });
      return revoked.changes;
    }).immediate();
    return res.status(200).json({
      success: true,
      message: "All other active sessions have been revoked.",
      data: { revokedCount: result },
    });
  } catch (error) {
    return next(error);
  }
});


router.post("/logout", authMiddleware, logout);

export default router;
