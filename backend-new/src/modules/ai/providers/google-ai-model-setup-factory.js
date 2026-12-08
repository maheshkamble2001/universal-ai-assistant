import { GoogleGenAI } from "@google/genai";
import {
  createGoogleAIModelSetup as createExternalGoogleAIModelSetup,
  createGoogleAIModelSetupRegistry as createExternalGoogleAIModelSetupRegistry,
  resolveGoogleAIModelConfig,
} from "../../../../../../external-setups/ai-providers/google-gemini/core/googleAIModelSetupFactory.js";

export { resolveGoogleAIModelConfig };

export function createGoogleAIModelSetup(modelKey, options = {}) {
  return createExternalGoogleAIModelSetup(modelKey, {
    ...options,
    GeminiClient: options.GeminiClient ?? GoogleGenAI,
  });
}

export function createGoogleAIModelSetupRegistry(options = {}) {
  return createExternalGoogleAIModelSetupRegistry({
    ...options,
    GeminiClient: options.GeminiClient ?? GoogleGenAI,
  });
}
