import { PROMPT_PROVIDER_SETUP_REGISTRY } from "../infrastructure/promptProviderSetupRegistry.js";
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

    async scan(_req, res) {
      const result = await scanPromptProviderSetups();
      return res.status(200).json({ success: true, data: result });
    },
  });
}
