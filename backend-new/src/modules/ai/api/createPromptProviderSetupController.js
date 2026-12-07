import { PROMPT_PROVIDER_SETUP_REGISTRY } from "../infrastructure/promptProviderSetupRegistry.js";
import { GEMINI_FREE_TIER_MODELS } from "../infrastructure/geminiFreeTierModelCatalog.js";
import { scanPromptProviderSetups } from "../infrastructure/promptProviderSetupScanner.js";

export function createPromptProviderSetupController() {
  return Object.freeze({
    list(_req, res) {
      return res.status(200).json({
        success: true,
        data: PROMPT_PROVIDER_SETUP_REGISTRY.map((item) => ({
          id: item.id,
          name: item.name,
          category: item.category,
          setupKind: item.setupKind,
          purpose: [...item.purpose],
          runtime: item.runtime,
          dependencies: [...item.dependencies],
          pythonDistribution: item.pythonDistribution ?? null,
          model: item.model ?? null,
          tokenCost: item.tokenCost,
          officialUrl: item.officialUrl ?? null,
          notes: item.notes,
        })),
      });
    },

    listModels(_req, res) {
      return res.status(200).json({
        success: true,
        data: {
          providerId: "google-gemini",
          pricingTier: "FREE_TIER",
          modelCount: GEMINI_FREE_TIER_MODELS.length,
          models: GEMINI_FREE_TIER_MODELS,
          source: "https://ai.google.dev/gemini-api/docs/pricing",
          note: "Free-tier pricing is documented by Google; actual model access, quotas, region availability, and account eligibility must be verified with the configured API key.",
        },
      });
    },

    async scan(_req, res) {
      const result = await scanPromptProviderSetups();
      return res.status(200).json({ success: true, data: result });
    },
  });
}
