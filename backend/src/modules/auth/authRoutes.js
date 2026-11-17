
import express from "express";
import rateLimit from "express-rate-limit";
import { register, login, logout } from "./authController.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { getSecurityLimit } from "../admin/services/adminSettingsService.js";

const router = express.Router();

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

router.post("/logout", authMiddleware, logout);

export default router;
