
import express from "express";
import rateLimit from "express-rate-limit";
import { Op } from "sequelize";
import { register, login, logout } from "./authController.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { getApplicationModels } from "../../database/models/applicationModels.js";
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

router.get("/sessions", sessionManagementLimiter, authMiddleware, async (req, res, next) => {
  try {
    const { AuthSession } = getApplicationModels().neon;
    const sessions = await AuthSession.findAll({
      where: {
        user_id: req.user.id,
        is_active: 1,
      },
      attributes: ["id", "created_at", "expires_at"],
      order: [["created_at", "DESC"]],
      limit: 50,
      raw: true,
    });

    const now = Date.now();
    const activeSessions = sessions
      .filter((session) => {
        const expiry = Date.parse(session.expires_at);
        return Number.isFinite(expiry) && expiry > now;
      })
      .map((session) => ({
        ...session,
        is_current: session.id === req.user.sessionId ? 1 : 0,
      }));

    return res.status(200).json({ success: true, data: activeSessions });
  } catch (error) {
    return next(error);
  }
});

router.post("/sessions/revoke-others", sessionManagementLimiter, authMiddleware, async (req, res, next) => {
  try {
    const { AuthSession } = getApplicationModels().neon;
    const { AuditLog } = getApplicationModels().supabase;
    const { revokedCount } = await AuthSession.sequelize.transaction(async (transaction) => {
      const [revokedCount] = await AuthSession.update(
        {
          is_active: 0,
          revoked_at: new Date().toISOString(),
        },
        {
          where: {
            user_id: req.user.id,
            is_active: 1,
            id: { [Op.ne]: req.user.sessionId },
          },
          transaction,
        },
      );
      return { revokedCount };
    });

    // Audit is persisted in Supabase after the Neon session transaction commits.
    await AuditLog.create({
      actor_user_id: req.user.id,
      action: "USER_REVOKED_OTHER_SESSIONS",
      entity_type: "AUTH_SESSION",
      entity_id: null,
      outcome: "SUCCESS",
      metadata_json: JSON.stringify({ revokedCount }),
      created_at: new Date().toISOString(),
    });

    return res.status(200).json({
      success: true,
      message: "All other active sessions have been revoked.",
      data: { revokedCount },
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/logout", authMiddleware, logout);

export default router;
