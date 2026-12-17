import { estimateProviderUsageCost } from "../../provider-management/application/estimateProviderUsageCost.js";

/**
 * Adds best-effort usage telemetry and one audit event for each real provider
 * execution. A retry is a separate execution and therefore a separate audit row.
 */
export function createProviderUsageTrackedRegistry({ registry, telemetry, activityService = null, now = () => Date.now(), logger = console } = {}) {
  if (!registry || typeof registry.executeModel !== "function" || typeof registry.listModels !== "function") {
    throw new TypeError("A provider registry with listModels() and executeModel() is required.");
  }
  if (!telemetry || typeof telemetry.record !== "function") {
    throw new TypeError("Provider usage telemetry is required.");
  }

  async function recordSafely(entry) {
    try {
      await telemetry.record(entry);
    } catch (error) {
      logger.warn?.("provider.usage.telemetry_write_failed", {
        providerId: entry.providerId,
        code: error?.code || "TELEMETRY_WRITE_FAILED",
      });
    }
  }

  async function auditSafely(event) {
    if (!activityService?.record) return;
    try { await activityService.record(event); }
    catch (error) {
      logger.warn?.("provider.usage.audit_write_failed", {
        providerId: event.details?.providerId,
        code: error?.code || "AUDIT_WRITE_FAILED",
      });
    }
  }

  return Object.freeze({
    listModels: (...args) => registry.listModels(...args),
    ...(typeof registry.listProviders === "function"
      ? { listProviders: (...args) => registry.listProviders(...args) }
      : {}),
    executeModel: async (providerId, modelKey, input = {}) => {
      const startedAt = now();
      const actorUserId = input.actorUserId ?? input.userId ?? null;
      if (input.chatAIActivity === true) await auditSafely({
        actorUserId,
        actorType: "AI",
        module: "AI",
        action: "ai.provider.model.selected",
        entityType: "ai_model_selection",
        outcome: "SUCCESS",
        requestId: input.requestId ?? null,
        details: { providerId, modelKey },
      });
      try {
        const result = await registry.executeModel(providerId, modelKey, input);
        const latencyMs = Math.max(0, now() - startedAt);
        const model = registry.listModels({ providerId }).find((item) => item.key === modelKey);
        const estimatedCost = result?.estimatedCost ?? estimateProviderUsageCost({ usage: result?.usage, pricing: model?.pricing });
        const enrichedResult = estimatedCost.available ? Object.freeze({ ...result, estimatedCost }) : result;
        await recordSafely({
          providerId, modelKey, success: true, latencyMs,
          usage: result?.usage ?? null,
          estimatedCost,
        });
        if (input.chatAIActivity === true) await auditSafely({
          actorUserId,
          actorType: "AI",
          module: "AI",
          action: "ai.provider.model.execution_succeeded",
          entityType: "ai_model_execution",
          outcome: "SUCCESS",
          requestId: input.requestId ?? null,
          details: {
            providerId,
            modelKey,
            latencyMs,
            inputTokens: result?.usage?.inputTokens ?? result?.usage?.promptTokens ?? null,
            outputTokens: result?.usage?.outputTokens ?? result?.usage?.completionTokens ?? null,
            estimatedCostUsd: estimatedCost.available && estimatedCost.currency === "USD" ? estimatedCost.estimatedCost : null,
          },
        });
        return enrichedResult;
      } catch (error) {
        const latencyMs = Math.max(0, now() - startedAt);
        await recordSafely({
          providerId, modelKey, success: false, latencyMs,
          statusCode: error?.status ?? error?.statusCode ?? null,
        });
        if (input.chatAIActivity === true) await auditSafely({
          actorUserId,
          actorType: "AI",
          module: "AI",
          action: "ai.provider.model.execution_failed",
          entityType: "ai_model_execution",
          outcome: "FAILURE",
          requestId: input.requestId ?? null,
          details: {
            providerId,
            modelKey,
            latencyMs,
            statusCode: error?.status ?? error?.statusCode ?? null,
            code: String(error?.code || "PROVIDER_EXECUTION_FAILED").slice(0, 100),
          },
        });
        throw error;
      }
    },
  });
}
