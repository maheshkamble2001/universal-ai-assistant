import { createGoogleAIModelSetup } from "../../core/googleAIModelSetupFactory.js";

export const GOOGLE_AI_MODEL_KEY = "gemini-3-1-flash-tts";
export const GOOGLE_AI_MODEL_NAME = "Gemini 3.1 Flash TTS";
export const GOOGLE_AI_MODEL_CAPABILITY = "text-to-speech";

/**
 * Creates the model-specific Google AI Studio setup.
 * Uses the shared external setup lifecycle and consuming backend SDK injection.
 * The API key is read server-side and is never returned in setup status.
 */
export function createSetup(options = {}) {
  return createGoogleAIModelSetup(GOOGLE_AI_MODEL_KEY, options);
}

export default createSetup;
