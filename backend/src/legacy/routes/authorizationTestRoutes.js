
import express from "express";
import { requireRole } from "../../middleware/roleMiddleware.js";
import { requirePermission } from "../../middleware/permissionMiddleware.js";
import authMiddleware from "../../middleware/authMiddleware.js";

const router = express.Router();

// Any authenticated active user
router.get("/user", authMiddleware, (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Authenticated user access granted.",
    data: { userId: req.user.id },
  });
});

router.get(
  "/users",
  authMiddleware,
  requirePermission("users.read"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Permission check passed.",
      data: {
        userId: req.user.id,
        permission: "users.read",
      },
    });
  }
);

// Master Admin only
router.get(
  "/master-admin",
  authMiddleware,
  requireRole("MASTER_ADMIN"),
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Master Admin access granted.",
      data: { userId: req.user.id },
    });
  }
);

export default router;
