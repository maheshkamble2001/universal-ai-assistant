import { createGroqModelSetup } from "../../core/groqModelSetupFactory.js";

export const GROQ_MODEL_KEY = "orpheus-v1-english";
export const GROQ_MODEL_NAME = "Orpheus V1 English";

/** Creates the model-specific Groq setup using an injected server-side SDK client. */
export function createSetup(options = {}) {
  return createGroqModelSetup(GROQ_MODEL_KEY, options);
}

export default createSetup;
