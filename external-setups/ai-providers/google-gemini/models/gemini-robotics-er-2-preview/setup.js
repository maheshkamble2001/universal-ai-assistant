import { createGoogleAIModelSetup } from "../../core/googleAIModelSetupFactory.js";

export const GOOGLE_AI_MODEL_KEY = "gemini-robotics-er-2-preview";
export const GOOGLE_AI_MODEL_NAME = "Gemini Robotics ER 2 Preview";
export const GOOGLE_AI_MODEL_CAPABILITY = "robotics";

/**
 * Creates the model-specific Google AI Studio setup.
 * The consuming backend injects its installed @google/genai SDK constructor.
 */
export function createSetup(options = {}) {
  return createGoogleAIModelSetup(GOOGLE_AI_MODEL_KEY, options);
}

export default createSetup;
