import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { createIdentityController } from "./createIdentityController.js";

export function createIdentityRouter({
  authService,
  userService,
  authenticate,
  isProduction = process.env.NODE_ENV === "production",
} = {}) {
  if (typeof authenticate !== "function") {
    throw new TypeError("An authentication middleware is required.");
  }

  const router = Router();
  const controller = createIdentityController({ authService, userService, isProduction });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many login attempts. Please try again later." },
  });
  const sessionLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many session management requests. Please try again later." },
  });

  router.post("/login", loginLimiter, controller.login);
  router.post("/logout", authenticate, controller.logout);
  router.get("/me", authenticate, controller.currentUser);
  router.get("/sessions", sessionLimiter, authenticate, controller.listSessions);
  router.post("/sessions/revoke-others", sessionLimiter, authenticate, controller.revokeOtherSessions);

  return router;
}
