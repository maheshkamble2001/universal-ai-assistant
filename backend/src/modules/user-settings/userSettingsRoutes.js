import express from "express";
import rateLimit from "express-rate-limit";
import authMiddleware from "../../middleware/authMiddleware.js";
import { getUserSettings, listUserSettingsHistory, updateUserSettings } from "./userSettingsService.js";

const router = express.Router();
router.use(authMiddleware);
router.use(rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many settings requests. Please try again later." },
}));

router.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Personal settings retrieved.",
    data: getUserSettings(req.user.id),
  });
});

router.patch("/", (req, res, next) => {
  try {
    const result = updateUserSettings(req.user.id, req.body?.preferences);
    return res.status(200).json({
      success: true,
      message: result.changedKeys.length ? "Personal settings saved." : "No preference changes detected.",
      data: result,
    });
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    return next(error);
  }
});

router.get("/history", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Personal configuration history retrieved.",
    data: listUserSettingsHistory(req.user.id, req.query.limit),
  });
});

export default router;
