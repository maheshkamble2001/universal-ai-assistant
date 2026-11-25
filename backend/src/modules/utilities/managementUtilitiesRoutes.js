import express from "express";
import rateLimit from "express-rate-limit";

import db from "../../config/database.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { requireMasterAdmin } from "../../middleware/requireMasterAdmin.js";
import { createAIProviderOrchestrator } from "../ai/services/aiProviderOrchestrator.js";
import { recordAuditEvent } from "../admin/services/auditLogService.js";
import { getUtilityCatalog, UTILITY_SCOPES } from "./utilityCatalog.js";
import { createUtilityExecutor } from "./utilityExecutionService.js";

const router = express.Router();
const executeUtility = createUtilityExecutor({
  database: db,
  generateAIResponse: createAIProviderOrchestrator({ database: db }),
});

const utilityLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many management utility requests. Try again later." },
});

router.use(authMiddleware, requireMasterAdmin);

router.get("/catalog", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Master Admin management utilities retrieved successfully.",
    data: getUtilityCatalog(UTILITY_SCOPES.MANAGEMENT),
  });
});

router.post("/execute", utilityLimiter, async (req, res, next) => {
  const utilityKey = typeof req.body?.utilityKey === "string" ? req.body.utilityKey : "";
  try {
    const data = await executeUtility({
      scope: UTILITY_SCOPES.MANAGEMENT,
      utilityKey,
      actor: req.user,
      input: req.body?.input,
      profileId: req.body?.profileId,
      responseLanguage: req.body?.responseLanguage ?? "auto",
    });

    try {
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "MASTER_ADMIN_UTILITY_EXECUTED",
        entityType: "AI_UTILITY",
        entityId: utilityKey,
        metadata: {
          capability: data.utility.capability,
          provider: data.result.provider,
          model: data.result.model,
        },
      });
    } catch {
      // Do not leak prompts or secrets; utility output remains read-only assistance.
    }

    return res.status(200).json({
      success: true,
      message: "Management utility completed successfully.",
      data,
    });
  } catch (error) {
    try {
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "MASTER_ADMIN_UTILITY_FAILED",
        entityType: "AI_UTILITY",
        entityId: utilityKey || null,
        outcome: "FAILURE",
        metadata: { statusCode: Number.isInteger(error.statusCode) ? error.statusCode : 500 },
      });
    } catch {
      // Audit failure must not expose request content or secrets.
    }
    return next(error);
  }
});

export default router;
