import express from "express";
import rateLimit from "express-rate-limit";

import db from "../../config/database.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { createAIProviderOrchestrator } from "../ai/services/aiProviderOrchestrator.js";
import { getUtilityCatalog, UTILITY_SCOPES } from "./utilityCatalog.js";
import { createUtilityExecutor } from "./utilityExecutionService.js";

const router = express.Router();
const executeUtility = createUtilityExecutor({
  database: db,
  generateAIResponse: createAIProviderOrchestrator({ database: db }),
});

const utilityLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many AI utility requests. Try again later." },
});

router.use(authMiddleware);

router.get("/catalog", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Available AI runtime utilities retrieved successfully.",
    data: getUtilityCatalog(UTILITY_SCOPES.AI_RUNTIME),
  });
});

router.post("/execute", utilityLimiter, async (req, res, next) => {
  try {
    const data = await executeUtility({
      scope: UTILITY_SCOPES.AI_RUNTIME,
      utilityKey: req.body?.utilityKey,
      actor: req.user,
      input: req.body?.input,
      profileId: req.body?.profileId,
      responseLanguage: req.body?.responseLanguage ?? "auto",
    });

    return res.status(200).json({
      success: true,
      message: "AI utility completed successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
