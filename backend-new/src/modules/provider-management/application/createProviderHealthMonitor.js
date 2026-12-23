function sanitizeMessage(value) {
  return String(value ?? "Provider connection test failed.")
    .replace(/(api.?key|secret|token|password|authorization)(\\s*[:=]\\s*)[^\\s,;]+/gi, "$1$2[REDACTED]")
    .slice(0, 300);
}

async function mapWithConcurrency(items, limit, callback) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await callback(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Executes real connection checks only for enabled models belonging to active
 * managed providers. It reuses registry.testModel() and the existing
 * ai_model_test_logs table; it never creates or alters database schema.
 */
export function createProviderHealthMonitor({
  registry,
  models,
  logger = console,
  concurrency = 3,
  failureThreshold = 3,
  cooldownMs = 900_000,
  now = () => Date.now(),
} = {}) {
  if (typeof registry?.testModel !== "function") {
    throw new TypeError("An AI provider registry with testModel() is required.");
  }
  if (!models?.AIProvider || !models?.AIModel || !models?.AIModelTestLog) {
    throw new TypeError("Managed AI provider, model and test-log models are required.");
  }
  const safeConcurrency = Math.max(1, Math.min(10, Number(concurrency) || 3));
  const safeFailureThreshold = Math.max(2, Math.min(10, Math.floor(Number(failureThreshold) || 3)));
  const safeCooldownMs = Math.max(60_000, Math.min(86_400_000, Number(cooldownMs) || 900_000));
  let running = false;

  return Object.freeze({
    async getUnhealthyProviders(candidates = []) {
      if (!Array.isArray(candidates) || candidates.length === 0) return Object.freeze([]);
      const normalized = candidates
        .filter((item) => item && item.providerId && item.modelKey)
        .map((item) => ({
          providerId: String(item.providerId).trim().toLowerCase(),
          modelKey: String(item.modelKey).trim(),
        }));
      if (!normalized.length) return Object.freeze([]);

      try {
        const providerSlugs = [...new Set(normalized.map((item) => item.providerId))];
        const providers = await models.AIProvider.findAll({
          where: { slug: providerSlugs },
          attributes: ["id", "slug"],
        });
        const providerIdBySlug = new Map(providers.map((item) => [
          String(item.slug || "").trim().toLowerCase(),
          Number(item.id),
        ]));
        const providerIds = [...new Set(providerIdBySlug.values())];
        if (!providerIds.length) return Object.freeze([]);

        const modelRows = await models.AIModel.findAll({
          where: {
            provider_id: providerIds,
            model_key: [...new Set(normalized.map((item) => item.modelKey))],
          },
          attributes: ["id", "provider_id", "model_key"],
        });
        const modelByCandidate = new Map(modelRows.map((item) => [
          `${Number(item.provider_id)}:${String(item.model_key)}`,
          item,
        ]));

        const unhealthy = [];
        await Promise.all(normalized.map(async (candidate) => {
          const providerId = providerIdBySlug.get(candidate.providerId);
          const model = modelByCandidate.get(`${providerId}:${candidate.modelKey}`);
          if (!providerId || !model) return;

          const history = await models.AIModelTestLog.findAll({
            where: { model_id: model.id },
            attributes: ["success", "tested_at", "id"],
            order: [["tested_at", "DESC"], ["id", "DESC"]],
            limit: safeFailureThreshold,
          });
          let consecutiveFailures = 0;
          for (const entry of history) {
            if (Number(entry.success) === 1 || entry.success === true) break;
            consecutiveFailures += 1;
          }
          if (consecutiveFailures >= safeFailureThreshold) {
            const latestTestAt = Date.parse(history[0]?.tested_at);
            const healthAgeMs = Number(now()) - latestTestAt;
            if (Number.isFinite(latestTestAt) && healthAgeMs >= 0 && healthAgeMs < safeCooldownMs) {
              unhealthy.push(candidate.providerId);
              logger.warn?.("provider.health.circuit_open", {
                providerId: candidate.providerId,
                modelKey: candidate.modelKey,
                consecutiveFailures,
                threshold: safeFailureThreshold,
                cooldownMs: safeCooldownMs,
                healthAgeMs,
              });
            } else {
              logger.info?.("provider.health.circuit_half_open", {
                providerId: candidate.providerId,
                modelKey: candidate.modelKey,
                consecutiveFailures,
                cooldownMs: safeCooldownMs,
              });
            }
          }
        }));
        return Object.freeze([...new Set(unhealthy)]);
      } catch (error) {
        // Health data is advisory: a read failure must not take every provider offline.
        logger.warn?.("provider.health.circuit_read_failed", {
          code: error?.code || "PROVIDER_HEALTH_READ_FAILED",
          message: sanitizeMessage(error?.message),
        });
        return Object.freeze([]);
      }
    },

    async runOnce({ testedBy = null } = {}) {
      if (running) {
        return Object.freeze({ status: "SKIPPED", reason: "MONITOR_ALREADY_RUNNING", tested: 0, succeeded: 0, failed: 0, results: [] });
      }
      running = true;
      try {
        const providers = await models.AIProvider.findAll({
          where: { is_enabled: 1 },
          attributes: ["id", "slug"],
        });
        if (!providers.length) {
          return Object.freeze({ status: "COMPLETED", tested: 0, succeeded: 0, failed: 0, results: [] });
        }

        const providerIds = providers.map((provider) => provider.id);
        const providerById = new Map(providers.map((provider) => [
          Number(provider.id),
          String(provider.slug || "").toLowerCase(),
        ]));
        const enabledModels = await models.AIModel.findAll({
          where: { provider_id: providerIds, is_enabled: 1 },
          attributes: ["id", "provider_id", "model_key"],
        });

        const results = await mapWithConcurrency(enabledModels, safeConcurrency, async (model) => {
          const providerId = providerById.get(Number(model.provider_id));
          if (!providerId) return { modelId: model.id, status: "SKIPPED", reason: "PROVIDER_NOT_ACTIVE" };

          const testedAt = new Date().toISOString();
          let result;
          try {
            result = await registry.testModel(providerId, model.model_key);
          } catch (error) {
            result = {
              success: false,
              providerId,
              modelKey: model.model_key,
              code: String(error?.code || "PROVIDER_TEST_FAILED").slice(0, 100),
              message: sanitizeMessage(error?.message),
              latencyMs: null,
              testedAt,
            };
          }
          if (!result) return { modelId: model.id, providerId, modelKey: model.model_key, status: "SKIPPED", reason: "MODEL_NOT_REGISTERED" };

          const checkedAt = result.testedAt || testedAt;
          const latencyMs = Number.isFinite(Number(result.latencyMs)) ? Math.max(0, Number(result.latencyMs)) : null;
          const message = result.success
            ? "Provider connection test succeeded."
            : sanitizeMessage(result.message || result.code);
          let historySaved = false;
          try {
            await models.AIModelTestLog.create({
              model_id: model.id,
              success: result.success ? 1 : 0,
              response_ms: latencyMs,
              message,
              tested_by: Number(testedBy) || null,
              tested_at: checkedAt,
            });
            await models.AIModel.update({
              last_test_status: result.success ? "passed" : "failed",
              last_tested_at: checkedAt,
              last_response_ms: latencyMs,
              updated_at: checkedAt,
            }, { where: { id: model.id } });
            historySaved = true;
          } catch (error) {
            logger.warn?.("provider.health.history_save_failed", {
              modelId: model.id,
              code: error?.code || "PROVIDER_TEST_HISTORY_SAVE_FAILED",
            });
          }
          return {
            modelId: model.id,
            providerId,
            modelKey: model.model_key,
            success: result.success === true,
            status: result.success === true ? "HEALTHY" : "UNHEALTHY",
            code: result.code || null,
            latencyMs,
            testedAt: checkedAt,
            historySaved,
          };
        });

        const tested = results.filter((item) => item.status === "HEALTHY" || item.status === "UNHEALTHY");
        const succeeded = tested.filter((item) => item.status === "HEALTHY").length;
        const failed = tested.length - succeeded;
        return Object.freeze({
          status: "COMPLETED",
          tested: tested.length,
          succeeded,
          failed,
          skipped: results.length - tested.length,
          results: Object.freeze(results),
        });
      } finally {
        running = false;
      }
    },
  });
}
