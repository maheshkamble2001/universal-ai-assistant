function parseBoolean(value) {
  if (value === undefined) return false;
  return value === true || value === "true" || value === "1";
}

export function createAIProviderRegistryController({ registry, managedModels = null } = {}) {
  if (!registry || typeof registry.listProviders !== "function" || typeof registry.listModels !== "function" || typeof registry.getModel !== "function") {
    throw new TypeError("AI provider registry is required.");
  }

  return Object.freeze({
    async listProviders(_req, res) {
      const data = typeof registry.listProvidersWithCredentialStatus === "function"
        ? await registry.listProvidersWithCredentialStatus()
        : registry.listProviders();
      return res.status(200).json({ success: true, data });
    },

    async listModels(req, res) {
      const filters = {
        providerId: req.query?.providerId,
        capability: req.query?.capability,
        modality: req.query?.modality,
        configuredOnly: parseBoolean(req.query?.configuredOnly),
      };
      const data = typeof registry.listModelsWithCredentialStatus === "function"
        ? await registry.listModelsWithCredentialStatus(filters)
        : registry.listModels(filters);
      return res.status(200).json({ success: true, data });
    },

    async testModel(req, res) {
      const result = await registry.testModel(req.params.providerId, req.params.modelKey);
      const data = result ? { ...result } : null;
      if (!data) {
        return res.status(404).json({
          success: false,
          code: "AI_MODEL_NOT_FOUND",
          message: "The requested provider model was not found.",
        });
      }
      if (managedModels?.AIProvider && managedModels?.AIModel && managedModels?.AIModelTestLog) {
        try {
          const provider = await managedModels.AIProvider.findOne({ where: { slug: String(req.params.providerId).toLowerCase() } });
          const model = provider ? await managedModels.AIModel.findOne({
            where: { provider_id: provider.id, model_key: String(req.params.modelKey) },
          }) : null;
          if (model) {
            const testedAt = data.testedAt || new Date().toISOString();
            const latencyMs = Number.isFinite(Number(data.latencyMs)) ? Math.max(0, Number(data.latencyMs)) : null;
            const message = data.success
              ? "Provider connection test succeeded."
              : String(data.message || data.code || "Provider connection test failed.")
                  .replace(/(api.?key|secret|token|password|authorization)(\\s*[:=]\\s*)[^\\s,;]+/gi, "$1$2[REDACTED]")
                  .slice(0, 300);
            await managedModels.AIModelTestLog.create({
              model_id: model.id,
              success: data.success ? 1 : 0,
              response_ms: latencyMs,
              message,
              tested_by: Number(req.user?.id ?? req.auth?.userId ?? req.userId) || null,
              tested_at: testedAt,
            });
            await model.update({
              last_test_status: data.success ? "passed" : "failed",
              last_tested_at: testedAt,
              last_response_ms: latencyMs,
              updated_at: testedAt,
            });
            data.historySaved = true;
          }
        } catch {
          // Provider test results remain available even if optional history storage is unavailable.
          data.historySaved = false;
        }
      }
      return res.status(data.success ? 200 : 502).json({ success: data.success, data });
    },

    getModel(req, res) {
      const data = registry.getModel(req.params.providerId, req.params.modelKey);
      if (!data) {
        return res.status(404).json({
          success: false,
          code: "AI_MODEL_NOT_FOUND",
          message: "The requested provider model was not found.",
        });
      }
      return res.status(200).json({ success: true, data });
    },
  });
}
