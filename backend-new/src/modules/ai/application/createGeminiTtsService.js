import { createGemini38FlashLiteTtsSetup } from "../../../../external-setups/ai-providers/google-gemini/models/gemini-3-8-flash-lite-tts/setup.js";
import { createGemini38FlashTtsSetup } from "../../../../external-setups/ai-providers/google-gemini/models/gemini-3-8-flash-tts/setup.js";

export const GEMINI_TTS_MODELS = Object.freeze([
  Object.freeze({ id: "gemini-3.8-flash-lite-tts", label: "Gemini 3.8 Flash Lite TTS", setup: createGemini38FlashLiteTtsSetup }),
  Object.freeze({ id: "gemini-3.8-flash-tts", label: "Gemini 3.8 Flash TTS", setup: createGemini38FlashTtsSetup }),
]);
export const DEFAULT_GEMINI_TTS_MODEL = "gemini-3.8-flash-lite-tts";

function createTtsServiceError(message, code, statusCode, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export function createGeminiTtsService({
  env = process.env,
  setups,
} = {}) {
  const setupMap = new Map(GEMINI_TTS_MODELS.map((model) => [
    model.id,
    setups?.[model.id] ?? model.setup({ env }),
  ]));
  const requestedModel = String(env.GEMINI_TTS_MODEL ?? "").trim();
  const selectedModel = setupMap.has(requestedModel) ? requestedModel : DEFAULT_GEMINI_TTS_MODEL;

  function resolveModel(modelId = selectedModel) {
    const model = String(modelId ?? selectedModel).trim();
    const setup = setupMap.get(model);
    if (!setup) {
      throw createTtsServiceError(
        "The requested Gemini TTS model is not supported.",
        "GEMINI_TTS_MODEL_UNSUPPORTED",
        400,
      );
    }
    return { model, setup };
  }

  return Object.freeze({
    getStatus() {
      const models = GEMINI_TTS_MODELS.map((entry) => {
        const status = setupMap.get(entry.id).getStatus();
        return {
          id: entry.id,
          label: entry.label,
          providerId: "google-gemini",
          capability: "text-to-speech",
          configured: status.configured,
          defaultVoice: status.defaultVoice,
          selected: entry.id === selectedModel,
        };
      });
      return Object.freeze({
        provider: "Google Gemini",
        providerId: "google-gemini",
        capability: "text-to-speech",
        selectedModel: setupMap.has(selectedModel) ? selectedModel : DEFAULT_GEMINI_TTS_MODEL,
        configured: models.some((item) => item.selected && item.configured),
        models,
      });
    },

    async generateSpeech({ model, text, voiceName, style, signal } = {}) {
      const resolved = resolveModel(model);
      return resolved.setup.generateSpeech({ text, voiceName, style, signal });
    },

    async testConnection({ model } = {}) {
      const resolved = resolveModel(model);
      return resolved.setup.testConnection();
    },
  });
}
