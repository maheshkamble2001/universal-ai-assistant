export {
  GOOGLE_AI_MODEL_CATALOG,
  getGoogleAIModelByKey,
  getGoogleAIModelsByCapability,
  getCallableGoogleAIModels,
} from "./catalog/model-catalog.js";

export {
  createGoogleAIModelSetup,
  createGoogleAIModelSetupRegistry,
  resolveGoogleAIModelConfig,
} from "./core/googleAIModelSetupFactory.js";

export {
  createGoogleGeminiClient,
  resolveGoogleGeminiApiKey,
  GOOGLE_GEMINI_API_KEY_ENV_NAMES,
} from "./client/createGoogleGeminiClient.js";

export {
  createGoogleGeminiModelRegistry,
  extractGoogleGeminiText,
  normalizeGoogleGeminiError,
  resolveGoogleGeminiCredentials,
} from "./utility.js";

export { createGeminiLiveAudioUtility } from "./liveAudioUtility.js";
