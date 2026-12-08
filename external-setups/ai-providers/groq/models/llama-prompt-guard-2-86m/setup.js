import { createGroqModelSetup } from "../../core/groqModelSetupFactory.js";

export const GROQ_MODEL_KEY = "llama-prompt-guard-2-86m";
export const GROQ_MODEL_NAME = "Llama Prompt Guard 2 86M";

/** Creates the model-specific Groq setup using an injected server-side SDK client. */
export function createSetup(options = {}) {
  return createGroqModelSetup(GROQ_MODEL_KEY, options);
}

export default createSetup;
