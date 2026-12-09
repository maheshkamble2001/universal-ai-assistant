import { createGoogleAIModelSetup } from "../../core/googleAIModelSetupFactory.js";

export const GOOGLE_AI_MODEL_KEY = "gemini-3-5-live-translate";
export const GOOGLE_AI_MODEL_NAME = "Gemini 3.5 Live Translate";
export const GOOGLE_AI_MODEL_CAPABILITY = "live-translation";

/**
 * Creates the model-specific Google AI Studio setup.
 * Uses the shared external setup lifecycle and consuming backend SDK injection.
 * The API key is read server-side and is never returned in setup status.
 */
export function createSetup(options = {}) {
  return createGoogleAIModelSetup(GOOGLE_AI_MODEL_KEY, options);
}

export default createSetup;
