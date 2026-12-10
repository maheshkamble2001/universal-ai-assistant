import { createGoogleAIModelSetup } from "../../core/googleAIModelSetupFactory.js";

export const GOOGLE_AI_MODEL_KEY = "gemini-3-5-transcribe-live";
export const GOOGLE_AI_MODEL_NAME = "Gemini 3.5 Transcribe Live";
export const GOOGLE_AI_MODEL_CAPABILITY = "transcription";

/**
 * Creates the model-specific Google AI Studio setup.
 * Uses the shared external setup lifecycle and consuming backend SDK injection.
 * The API key is read server-side and is never returned in setup status.
 */
export function createSetup(options = {}) {
  return createGoogleAIModelSetup(GOOGLE_AI_MODEL_KEY, options);
}

export default createSetup;
