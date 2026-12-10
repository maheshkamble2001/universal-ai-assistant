import { createGroqModelSetup } from "../../core/groqModelSetupFactory.js";

export const GROQ_MODEL_KEY = "whisper-large-v3-turbo";
export const GROQ_MODEL_NAME = "Whisper Large V3 Turbo";

/** Creates the model-specific Groq setup using an injected server-side SDK client. */
export function createSetup(options = {}) {
  return createGroqModelSetup(GROQ_MODEL_KEY, options);
}

export default createSetup;
