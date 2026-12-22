import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
import { createManagedAIModelsController } from "./createManagedAIModelsController.js";
import { createProviderCredentialController } from "./createProviderCredentialController.js";
import { createProviderReportingCredentialController } from "./createProviderReportingCredentialController.js";

export function createManagedAIModelsRouter({ authenticate, models, encryptionKey = null, encryptionKeyring = encryptionKey, auditLogger = null, auditModel = null, getHealthExecutionStatus = null, usageTelemetry = null, runtimeMapping = null, quotaService = null, runtimeRegistry = null } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createManagedAIModelsController({ models, auditLogger, auditModel, getHealthExecutionStatus, usageTelemetry, runtimeMapping, quotaService, runtimeRegistry });
  const credentials = createProviderCredentialController({ models, encryptionKey, encryptionKeyring, auditLogger });
  const reportingCredentials = createProviderReportingCredentialController({ model: models.AIProviderReportingCredential, encryptionKey, encryptionKeyring, auditLogger });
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
  router.get("/", controller.listModels);
  router.post("/", controller.createModel);
  router.patch("/:modelId", controller.updateModel);
  router.patch("/:modelId/enabled", controller.setModelEnabled);
  router.post("/:modelId/test", controller.testModelConnection);
  router.get("/:modelId/test-logs", controller.listTestLogs);
  return router;
}
