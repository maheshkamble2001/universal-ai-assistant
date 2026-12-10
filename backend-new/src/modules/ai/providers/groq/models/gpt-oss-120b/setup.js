import { createGroqModelSetup } from "../../core/groqModelSetupFactory.js";

export const GROQ_MODEL_KEY = "gpt-oss-120b";
export const GROQ_MODEL_NAME = "OpenAI GPT OSS 120B";

/** Creates the model-specific Groq setup using an injected server-side SDK client. */
export function createSetup(options = {}) {
  return createGroqModelSetup(GROQ_MODEL_KEY, options);
}

export default createSetup;
