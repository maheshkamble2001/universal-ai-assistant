function parseBoolean(value) {
  if (value === undefined) return false;
  return value === true || value === "true" || value === "1";
}

export function createAIProviderRegistryController({ registry } = {}) {
  if (!registry || typeof registry.listProviders !== "function" || typeof registry.listModels !== "function" || typeof registry.getModel !== "function") {
    throw new TypeError("AI provider registry is required.");
  }

  return Object.freeze({
    listProviders(_req, res) {
      return res.status(200).json({
        success: true,
        data: registry.listProviders(),
      });
    },

    listModels(req, res) {
      const data = registry.listModels({
        providerId: req.query?.providerId,
        capability: req.query?.capability,
        modality: req.query?.modality,
        configuredOnly: parseBoolean(req.query?.configuredOnly),
      });
      return res.status(200).json({ success: true, data });
    },

    async testModel(req, res) {
      const data = await registry.testModel(req.params.providerId, req.params.modelKey);
      if (!data) {
        return res.status(404).json({
          success: false,
          code: "AI_MODEL_NOT_FOUND",
          message: "The requested provider model was not found.",
        });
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
