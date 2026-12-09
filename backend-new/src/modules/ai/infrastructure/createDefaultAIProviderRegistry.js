import {
  createGoogleGeminiModelRegistry,
  resolveGoogleGeminiCredentials,
} from "../../../../../external-setups/ai-providers/google-gemini/utility.js";
import {
  createGroqModelRegistry,
  resolveGroqCredentials,
} from "../../../../../external-setups/ai-providers/groq/utility.js";
import { createAIProviderRegistry } from "../application/createAIProviderRegistry.js";

/**
 * The default runtime registry currently includes the provider setups that
 * exist in external-setups. New providers can be registered without changing
 * the provider-independent registry implementation.
 */
export function createDefaultAIProviderRegistry({ env = process.env, groqClient, GroqClient, GeminiClient } = {}) {
  const googleGeminiModels = createGoogleGeminiModelRegistry({ env, GeminiClient });
  const groqModels = createGroqModelRegistry({ env, client: groqClient, GroqClient });

  return createAIProviderRegistry({
    providers: [
      {
        id: "google-gemini",
        name: "Google Gemini",
        category: "cloud",
        websiteUrl: "https://ai.google.dev/",
        documentationUrl: "https://ai.google.dev/gemini-api/docs",
        modelRegistry: googleGeminiModels,
        getCredentials: () => resolveGoogleGeminiCredentials({ env }),
      },
      {
        id: "groq",
        name: "Groq",
        category: "cloud",
        websiteUrl: "https://groq.com/",
        documentationUrl: "https://console.groq.com/docs",
        modelRegistry: groqModels,
        getCredentials: () => resolveGroqCredentials({ env }),
      },
    ],
  });
}
