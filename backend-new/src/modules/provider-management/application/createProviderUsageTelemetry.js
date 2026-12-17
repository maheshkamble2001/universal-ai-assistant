const METRICS = ["requests", "succeeded", "failed", "rateLimited", "inputTokens", "outputTokens", "latencyMsTotal", "estimatedCostMicroUsd", "pricedRequests"];

function safeId(value) {
  return String(value ?? "unknown").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "unknown";
}

function dayKey(date) {
  return date.toISOString().slice(0, 10);
}

function emptySummary(days, available = false) {
  return {
    available,
    days,
    totals: {
      requests: 0, succeeded: 0, failed: 0, rateLimited: 0,
      inputTokens: 0, outputTokens: 0, estimatedCostUsd: null,
      pricedRequests: 0, averageLatencyMs: null,
    },
    providers: [],
  };
}

export function createProviderUsageTelemetry({ redis = null, logger = console, retentionDays = 90, now = () => new Date() } = {}) {
  const client = redis?.client ?? redis;
  const retention = Math.max(1, Math.min(365, Number(retentionDays) || 90));

  async function record({ providerId, modelKey, success, latencyMs = null, usage = null, statusCode = null, estimatedCost = null } = {}) {
    if (!client || typeof client.multi !== "function") return false;
    const date = now();
    const key = `ai-usage:${dayKey(date)}`;
    const prefix = `${safeId(providerId)}|${safeId(modelKey)}|`;
    const inputTokens = Number(usage?.inputTokens ?? usage?.input_tokens ?? 0);
    const outputTokens = Number(usage?.outputTokens ?? usage?.output_tokens ?? 0);
    const latency = Number(latencyMs);
    const cost = Number(estimatedCost?.estimatedCost);
    const hasCost = estimatedCost?.available === true && Number.isFinite(cost) && cost >= 0 && estimatedCost?.currency === "USD";
    const increments = [
      ["requests", 1],
      [success === true ? "succeeded" : "failed", 1],
      ...(Number(statusCode) === 429 ? [["rateLimited", 1]] : []),
      ["inputTokens", Number.isFinite(inputTokens) && inputTokens > 0 ? Math.floor(inputTokens) : 0],
      ["outputTokens", Number.isFinite(outputTokens) && outputTokens > 0 ? Math.floor(outputTokens) : 0],
      ["latencyMsTotal", Number.isFinite(latency) && latency > 0 ? Math.floor(latency) : 0],
      ["estimatedCostMicroUsd", hasCost ? Math.round(cost * 1_000_000) : 0],
      ["pricedRequests", hasCost ? 1 : 0],
    ];
    try {
      const multi = client.multi();
      for (const [metric, amount] of increments) if (amount) multi.hIncrBy(key, prefix + metric, amount);
      multi.expire(key, retention * 24 * 60 * 60);
      await multi.exec();
      return true;
    } catch (error) {
      logger.warn?.("provider.usage.telemetry_write_failed", { code: error?.code || "REDIS_TELEMETRY_WRITE_FAILED" });
      return false;
    }
  }

  async function getSummary({ days = 30 } = {}) {
    const safeDays = Math.max(1, Math.min(90, Number(days) || 30));
    if (!client || typeof client.hGetAll !== "function") return emptySummary(safeDays);
    const totals = {
      requests: 0, succeeded: 0, failed: 0, rateLimited: 0,
      inputTokens: 0, outputTokens: 0, estimatedCostMicroUsd: 0,
      pricedRequests: 0, latencyMsTotal: 0,
    };
    const byModel = new Map();
    try {
      for (let offset = 0; offset < safeDays; offset += 1) {
        const date = now();
        date.setUTCDate(date.getUTCDate() - offset);
        const entries = await client.hGetAll(`ai-usage:${dayKey(date)}`);
        for (const [field, raw] of Object.entries(entries || {})) {
          const [providerId, modelKey, metric] = field.split("|");
          if (!providerId || !modelKey || !METRICS.includes(metric)) continue;
          const value = Math.max(0, Number(raw) || 0);
          const key = providerId + "|" + modelKey;
          const current = byModel.get(key) || {
            providerId, modelKey, requests: 0, succeeded: 0, failed: 0,
            rateLimited: 0, inputTokens: 0, outputTokens: 0,
            estimatedCostMicroUsd: 0, pricedRequests: 0, latencyMsTotal: 0,
          };
          current[metric] = (current[metric] || 0) + value;
          byModel.set(key, current);
          if (Object.hasOwn(totals, metric)) totals[metric] += value;
        }
      }
      const providersById = new Map();
      for (const item of byModel.values()) {
        let provider = providersById.get(item.providerId);
        if (!provider) {
          provider = {
            providerId: item.providerId, requests: 0, succeeded: 0, failed: 0,
            rateLimited: 0, inputTokens: 0, outputTokens: 0,
            estimatedCostUsd: 0, pricedRequests: 0, models: [],
          };
          providersById.set(item.providerId, provider);
        }
        const model = {
          modelKey: item.modelKey,
          requests: item.requests, succeeded: item.succeeded, failed: item.failed,
          rateLimited: item.rateLimited, inputTokens: item.inputTokens,
          outputTokens: item.outputTokens,
          estimatedCostUsd: item.pricedRequests ? item.estimatedCostMicroUsd / 1_000_000 : null,
          pricedRequests: item.pricedRequests,
          averageLatencyMs: item.requests ? Math.round(item.latencyMsTotal / item.requests) : null,
        };
        provider.models.push(model);
        for (const metric of ["requests", "succeeded", "failed", "rateLimited", "inputTokens", "outputTokens", "pricedRequests"]) {
          provider[metric] += item[metric];
        }
        provider.estimatedCostUsd += item.estimatedCostMicroUsd / 1_000_000;
      }
      return {
        available: true,
        days: safeDays,
        totals: {
          requests: totals.requests, succeeded: totals.succeeded, failed: totals.failed,
          rateLimited: totals.rateLimited, inputTokens: totals.inputTokens,
          outputTokens: totals.outputTokens,
          estimatedCostUsd: totals.pricedRequests ? totals.estimatedCostMicroUsd / 1_000_000 : null,
          pricedRequests: totals.pricedRequests,
          averageLatencyMs: totals.requests ? Math.round(totals.latencyMsTotal / totals.requests) : null,
        },
        providers: [...providersById.values()].map((provider) => ({ ...provider, estimatedCostUsd: provider.pricedRequests ? provider.estimatedCostUsd : null })),
      };
    } catch (error) {
      logger.warn?.("provider.usage.telemetry_read_failed", { code: error?.code || "REDIS_TELEMETRY_READ_FAILED" });
      return emptySummary(safeDays);
    }
  }

  return Object.freeze({ record, getSummary });
}
