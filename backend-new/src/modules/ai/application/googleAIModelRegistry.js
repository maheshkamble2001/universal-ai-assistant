import { GOOGLE_AI_MODEL_CATALOG } from "../providers/google-ai-model-catalog.js";
import { createGoogleAIModelSetup } from "../providers/google-ai-model-setup-factory.js";

export function createGoogleAIModelRegistry(options = {}) {
  const setups = new Map(GOOGLE_AI_MODEL_CATALOG.map((model) => [
    model.key,
    createGoogleAIModelSetup(model.key, options),
  ]));

  return Object.freeze({
    list() {
      return GOOGLE_AI_MODEL_CATALOG.map((model) => {
        const status = setups.get(model.key).getStatus();
        return Object.freeze({
          key: model.key,
          name: model.name,
          family: model.family,
          modality: model.modality,
          capability: model.capability,
          apiModelId: model.apiModelId,
          apiSurface: model.apiSurface ?? null,
          status: model.status,
          configured: status.configured,
          ready: status.ready,
          note: model.note ?? model.aliasNote ?? null,
        });
      });
    },
    get(modelKey) {
      return setups.get(modelKey) ?? null;
    },
  });
}
