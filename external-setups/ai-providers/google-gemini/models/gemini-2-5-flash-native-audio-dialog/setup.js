import { createGoogleAIModelSetup } from "../../core/googleAIModelSetupFactory.js";

export const GOOGLE_AI_MODEL_KEY = "gemini-2-5-flash-native-audio-dialog";
export const GOOGLE_AI_MODEL_NAME = "Gemini 2.5 Flash Native Audio Dialog";
export const GOOGLE_AI_MODEL_CAPABILITY = "native-audio-dialog";

/**
 * Creates the model-specific Google AI Studio setup.
 * Uses the shared external setup lifecycle and consuming backend SDK injection.
 * The API key is read server-side and is never returned in setup status.
 */
export function createSetup(options = {}) {
  return createGoogleAIModelSetup(GOOGLE_AI_MODEL_KEY, options);
}

export default createSetup;
