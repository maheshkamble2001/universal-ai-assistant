import { createGoogleAIModelSetup } from "../../core/googleAIModelSetupFactory.js";

export const GOOGLE_AI_MODEL_KEY = "lyria-realtime";
export const GOOGLE_AI_MODEL_NAME = "Lyria Realtime";
export const GOOGLE_AI_MODEL_CAPABILITY = "music-generation";

/**
 * Optional music-generation setup. This is separate from conversational AI,
 * speech recognition, and text-to-speech setup.
 */
export function createSetup(options = {}) {
  return createGoogleAIModelSetup(GOOGLE_AI_MODEL_KEY, options);
}

export default createSetup;
