import express from "express";
import rateLimit from "express-rate-limit";

import db from "../../config/database.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { createAIProviderOrchestrator } from "../ai/services/aiProviderOrchestrator.js";
import {
  applyRegenerationPreview,
  createProviderRegistryEntry,
  createProviderVersion,
  createRegenerationPreview,
  deleteProviderRegistryEntry,
  deleteProviderVersion,
  getProviderRegistryDetails,
  listProviderRegistry,
  updateProviderRegistryEntry,
  updateProviderVersion,
} from "./providerRegistryService.js";

const router = express.Router();
const generateAIResponse = createAIProviderOrchestrator({ database: db });

const regenerateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Provider regeneration limit reached. Try again later." },
});

router.use(authMiddleware);

router.get("/", (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Provider registry retrieved successfully.",
      data: listProviderRegistry(db, req.user),
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/:providerId", (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Provider details retrieved successfully.",
      data: getProviderRegistryDetails(db, req.params.providerId, req.user),
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/", (req, res, next) => {
  try {
    const data = createProviderRegistryEntry(db, req.user, req.body || {});
    return res.status(201).json({ success: true, message: "Personal Provider added.", data });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:providerId", (req, res, next) => {
  try {
    const data = updateProviderRegistryEntry(db, req.user, req.params.providerId, req.body || {});
    return res.status(200).json({ success: true, message: "Provider updated.", data });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:providerId", (req, res, next) => {
  try {
    const data = deleteProviderRegistryEntry(db, req.user, req.params.providerId);
    return res.status(200).json({ success: true, message: "Provider removed from your personal registry.", data });
  } catch (error) {
    return next(error);
  }
});

router.post("/:providerId/versions", (req, res, next) => {
  try {
    const data = createProviderVersion(db, req.user, req.params.providerId, req.body || {});
    return res.status(201).json({ success: true, message: "Provider Version added.", data });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:providerId/versions/:versionId", (req, res, next) => {
  try {
    const data = updateProviderVersion(db, req.user, req.params.providerId, req.params.versionId, req.body || {});
    return res.status(200).json({ success: true, message: "Provider Version updated.", data });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:providerId/versions/:versionId", (req, res, next) => {
  try {
    const data = deleteProviderVersion(db, req.user, req.params.providerId, req.params.versionId);
    return res.status(200).json({ success: true, message: "Provider Version removed.", data });
  } catch (error) {
    return next(error);
  }
});

// Main AI creates a discovery draft from its model knowledge. It cannot browse from
// this endpoint, so every candidate remains UNVERIFIED and no old entry is removed.
router.post("/regenerate/preview", regenerateLimiter, async (req, res, next) => {
  try {
    const existing = listProviderRegistry(db, req.user).map((provider) => ({
      slug: provider.slug,
      name: provider.name,
      scope: provider.scope,
      lifecycleStatus: provider.lifecycle_status,
    }));
    const scope = typeof req.body?.scope === "string" ? req.body.scope.trim().slice(0, 80) : "general-purpose AI providers";
    const prompt = [
      "Create a cautious discovery draft for an AI Provider catalogue.",
      "This runtime has no web-browsing or source-fetching capability. Do not claim that you searched the internet or verified current availability.",
      "Return ONLY valid JSON with shape: { \"candidates\": [ { \"name\": string, \"slug\": string, \"company\": string|null, \"providerType\": \"cloud\"|\"local\"|\"self_hosted\", \"description\": string, \"websiteUrl\": string|null, \"documentationUrl\": string|null, \"versions\": [ { \"versionType\": \"API\"|\"MODEL\", \"versionKey\": string, \"displayName\": string, \"documentationUrl\": string|null, \"sourceUrl\": string|null } ] } ] }.",
      "Only include Provider names and version identifiers you know with reasonable confidence. If uncertain, omit them. Never invent URLs; use null when you cannot confidently recall the exact official URL.",
      "Keep the response under 12000 characters and at most 30 Providers, each with at most 30 Versions.",
      `Requested discovery scope: ${scope}`,
      `Existing registry (reference only; do not duplicate): ${JSON.stringify(existing)}`,
    ].join("\n\n");

    const result = await generateAIResponse(prompt, null, [], "auto", "", {});
    const aiData = result?.body?.data;
    const reply = aiData?.reply;
    if (!result?.body?.success || typeof reply !== "string") {
      return res.status(result?.status || 502).json({
        success: false,
        message: result?.body?.message || "Main AI could not create a Provider discovery draft.",
      });
    }
    if (aiData.degraded === true) {
      return res.status(503).json({
        success: false,
        message: "Provider discovery is temporarily unavailable because no external AI Provider generated a draft. Check an enabled Provider and try again. No registry changes were made.",
        data: { fallbackMode: aiData.fallbackMode || "DEGRADED", providerFailures: aiData.providerFailures || [] },
      });
    }

    const { parseProviderDiscoveryResponse } = await import("./providerDiscoveryResponse.js");
    const parsedResult = parseProviderDiscoveryResponse(reply);
    if (!parsedResult.success) {
      console.warn("Provider discovery response was rejected:", { reason: parsedResult.reason });
      return res.status(502).json({
        success: false,
        message: "Main AI did not return a valid Provider discovery JSON draft. No registry changes were made. Try again or check the configured Provider model.",
      });
    }

    const preview = createRegenerationPreview(db, req.user, parsedResult.data.candidates);
    return res.status(200).json({
      success: true,
      message: "Discovery preview created. Candidates are unverified; review before applying.",
      data: {
        ...preview,
        discovery: {
          source: "MAIN_AI_MODEL_KNOWLEDGE",
          provider: result.body.data.provider || "Main AI",
          model: result.body.data.model || "Not reported",
          sourceVerificationStatus: "UNVERIFIED",
          webSearchPerformed: false,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/regenerate/:runId/apply", (req, res, next) => {
  try {
    const data = applyRegenerationPreview(db, req.user, req.params.runId);
    return res.status(200).json({
      success: true,
      message: "Safe regeneration changes applied. Existing unverified or missing Providers were retained.",
      data,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
