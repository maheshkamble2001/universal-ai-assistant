import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { createManagedAIModelsController } from "./createManagedAIModelsController.js";
import { createProviderCredentialController } from "./createProviderCredentialController.js";
import { createProviderReportingCredentialController } from "./createProviderReportingCredentialController.js";
import { createProviderCredentialRotationService } from "../infrastructure/createProviderCredentialRotationService.js";

export function createManagedAIModelsRouter({ authenticate, models, encryptionKey = null, encryptionKeyring = encryptionKey, auditLogger = null, auditModel = null, approvalService = null, getHealthExecutionStatus = null, usageTelemetry = null, runtimeMapping = null, quotaService = null, runtimeRegistry = null, logger = null } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createManagedAIModelsController({ models, auditLogger, auditModel, getHealthExecutionStatus, usageTelemetry, runtimeMapping, quotaService, runtimeRegistry });
  const credentials = createProviderCredentialController({ models, encryptionKey, encryptionKeyring, auditLogger });
  const reportingCredentials = createProviderReportingCredentialController({ model: models.AIProviderReportingCredential, encryptionKey, encryptionKeyring, auditLogger });
  const credentialRotation = auditModel && encryptionKeyring?.active?.key
    ? createProviderCredentialRotationService({
      AIProvider: models.AIProvider,
      AIProviderReportingCredential: models.AIProviderReportingCredential,
      AuditLog: auditModel,
      encryptionKeyring,
    })
    : null;
  router.use(authenticate, createMasterAdminMiddleware());
  router.get("/health-summary", controller.getHealthSummary);
  router.get("/runtime-mapping", controller.getRuntimeMappingSummary);
  router.get("/usage-summary", controller.getUsageSummary);
  router.get("/quota-summary", controller.getQuotaSummary);
  router.get("/providers", controller.listProviders);
  router.post("/providers/:providerId/sync-runtime-models", controller.syncRuntimeModels);
  router.post("/providers", controller.createProvider);
  router.patch("/providers/:providerId", controller.updateProvider);
  router.patch("/providers/:providerId/enabled", controller.setProviderEnabled);
  router.get("/providers/:providerId/activation-history", controller.listProviderActivationHistory);
  router.get("/providers/:providerId/credentials", credentials.getStatus);
  router.put("/providers/:providerId/credentials", credentials.save);
  router.delete("/providers/:providerId/credentials", credentials.clear);
  router.get("/reporting-credentials/:providerSlug", reportingCredentials.getStatus);
  router.put("/reporting-credentials/:providerSlug", reportingCredentials.save);
  router.delete("/reporting-credentials/:providerSlug", reportingCredentials.clear);
  router.get("/credentials/rotation/preview", async (_req, res) => {
    if (!credentialRotation) return res.status(503).json({
      success: false, code: "PROVIDER_CREDENTIAL_ROTATION_UNAVAILABLE",
      message: "Credential rotation requires the provider keyring and existing audit storage.",
    });
    try {
      const data = await credentialRotation.preview();
      return res.status(200).json({
        success: true,
        message: "Credential rotation preview generated. No credentials were changed.",
        data,
      });
    } catch (error) {
      const databaseError = error?.parent || error?.original || null;
      logger?.error?.("provider.credentials.rotation.preview_failed", {
        code: error?.code || "PROVIDER_CREDENTIAL_ROTATION_PREVIEW_FAILED",
        errorName: error?.name || "Error",
        status: Number(error?.status) || 500,
        databaseErrorName: databaseError?.name || null,
        databaseErrorCode: databaseError?.code || null,
        databaseSqlState: databaseError?.sqlState || databaseError?.sqlstate || null,
        databaseMessage: typeof databaseError?.message === "string"
          ? databaseError.message.replace(/\s+/g, " ").slice(0, 240)
          : null,
      });
      return res.status(Number(error?.status) || 500).json({
        success: false,
        code: error?.code || "PROVIDER_CREDENTIAL_ROTATION_PREVIEW_FAILED",
        message: "Credential rotation preview failed.",
      });
    }
  });
  router.post("/credentials/rotation/execute", async (req, res) => {
    if (!credentialRotation || !approvalService) return res.status(503).json({
      success: false, code: "PROVIDER_CREDENTIAL_ROTATION_UNAVAILABLE",
      message: "Credential rotation requires the provider keyring, existing audit storage, and approval service.",
    });
    let executionStarted = false;
    let approvalRequestId = null;
    const actor = Object.freeze({ type: "SYSTEM_SERVICE", id: "provider-credential-rotation" });
    try {
      const preview = await credentialRotation.preview();
      const planHash = req.body?.planHash;
      if (typeof planHash !== "string" || !/^[a-f0-9]{64}$/.test(planHash)) {
        return res.status(400).json({
          success: false, code: "PROVIDER_CREDENTIAL_ROTATION_PLAN_REQUIRED",
          message: "A valid preview planHash is required.",
        });
      }
      if (preview.planHash !== planHash) return res.status(409).json({
        success: false, code: "PROVIDER_CREDENTIAL_ROTATION_PLAN_STALE",
        message: "Provider credentials changed after preview. Generate a new preview.",
      });
      if (!preview.safeToRotate) return res.status(409).json({
        success: false, code: "PROVIDER_CREDENTIAL_ROTATION_BLOCKED",
        message: "Credential rotation is blocked until every stored credential can be decrypted.",
      });
      if (preview.summary.ROTATION_REQUIRED === 0) return res.status(200).json({
        success: true, message: "All configured provider credentials already use the active key.",
        data: { rotated: 0, planHash: preview.planHash, activeKeyId: preview.activeKeyId },
      });
      const envelope = {
        requestType: "PROVIDER_CREDENTIAL_KEY_ROTATION",
        target: { scope: "ALL_MANAGED_PROVIDER_CREDENTIALS" },
        action: { operation: "ROTATE_PROVIDER_CREDENTIAL_ENCRYPTION_KEY" },
        plan: { planHash: preview.planHash, activeKeyId: preview.activeKeyId, summary: preview.summary },
        planVersion: 1,
        riskLevel: "HIGH",
        requiredPermissions: ["provider.credentials.rotate"],
      };
      const requestedId = req.body?.approvalRequestId;
      if (typeof requestedId !== "string" || !requestedId.trim()) {
        const approval = await approvalService.submit({ ...envelope, expiresInMinutes: 60 }, req.auth);
        return res.status(202).json({
          success: true, approvalRequired: true,
          message: "Credential rotation approval request submitted. No credentials were changed.",
          data: {
            approvalRequestId: approval.requestId,
            status: approval.status,
            expiresAt: approval.expiresAt,
            planHash: preview.planHash,
            summary: preview.summary,
          },
        });
      }
      approvalRequestId = requestedId.trim();
      await approvalService.authorizeExecution(approvalRequestId, envelope, actor);
      await approvalService.startExecution(approvalRequestId, actor);
      executionStarted = true;
      const result = await credentialRotation.rotate({
        expectedPlanHash: preview.planHash,
        actorUserId: req.auth?.userId ?? null,
      });
      await approvalService.completeExecution(approvalRequestId, "SUCCEEDED", actor);
      executionStarted = false;
      return res.status(200).json({
        success: true, message: "Approved provider credential key rotation completed.",
        data: result,
      });
    } catch (error) {
      if (executionStarted && approvalRequestId) {
        try { await approvalService.completeExecution(approvalRequestId, "FAILED", actor); }
        catch { /* Preserve the original rotation failure. */ }
      }
      const status = Number(error?.statusCode ?? error?.status);
      return res.status(status >= 400 && status <= 599 ? status : 500).json({
        success: false,
        code: error?.code || "PROVIDER_CREDENTIAL_ROTATION_FAILED",
        message: error?.message || "Provider credential rotation failed.",
      });
    }
  });
  router.get("/", controller.listModels);
  router.post("/", controller.createModel);
  router.patch("/:modelId", controller.updateModel);
  router.patch("/:modelId/enabled", controller.setModelEnabled);
  router.post("/:modelId/test", controller.testModelConnection);
  router.get("/:modelId/test-logs", controller.listTestLogs);
  return router;
}
