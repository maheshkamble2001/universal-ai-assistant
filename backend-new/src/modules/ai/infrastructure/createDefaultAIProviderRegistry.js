import {
  createGoogleGeminiModelRegistry,
  resolveGoogleGeminiCredentials,
} from "../providers/google-gemini/utility.js";
import {
  createGroqModelRegistry,
  resolveGroqCredentials,
} from "../providers/groq/utility.js";
import { createOpenAIModelRegistry, resolveOpenAICredentials } from "../providers/openai/utility.js";
import { createDeepSeekModelRegistry, resolveDeepSeekCredentials } from "../providers/deepseek/utility.js";
import { createAnthropicModelRegistry, resolveAnthropicCredentials } from "../providers/anthropic/utility.js";
import { createNvidiaNimModelRegistry, resolveNvidiaNimCredentials } from "../providers/nvidia-nim/utility.js";
import { createAIProviderRegistry } from "../application/createAIProviderRegistry.js";

/**
 * The default runtime registry currently includes the provider setups that
 * are available in backend-new. New providers can be registered without changing
 * the provider-independent registry implementation.
 */
export function createDefaultAIProviderRegistry({ env = process.env, groqClient, GroqClient, GeminiClient, openAIClient, deepSeekClient, anthropicClient, nvidiaNimClient, credentialResolver = null } = {}) {
  const googleGeminiModels = createGoogleGeminiModelRegistry({ env, GeminiClient, credentialResolver });
  const groqModels = createGroqModelRegistry({ env, client: groqClient, GroqClient, credentialResolver });
  const openAIModels = createOpenAIModelRegistry({ env, client: openAIClient, credentialResolver });
  const deepSeekModels = createDeepSeekModelRegistry({ env, client: deepSeekClient, credentialResolver });
  const anthropicModels = createAnthropicModelRegistry({ env, client: anthropicClient, credentialResolver });
  const nvidiaNimModels = createNvidiaNimModelRegistry({ env, client: nvidiaNimClient, credentialResolver });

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
        id: "openai", name: "OpenAI", category: "cloud", websiteUrl: "https://openai.com/", documentationUrl: "https://platform.openai.com/docs",
        modelRegistry: openAIModels, getCredentials: () => resolveOpenAICredentials({ env }),
      },
      {
        id: "deepseek", name: "DeepSeek", category: "cloud", websiteUrl: "https://www.deepseek.com/", documentationUrl: "https://api-docs.deepseek.com/",
        modelRegistry: deepSeekModels, getCredentials: () => resolveDeepSeekCredentials({ env }),
      },
      {
        id: "anthropic", name: "Anthropic Claude", category: "cloud", websiteUrl: "https://www.anthropic.com/", documentationUrl: "https://docs.anthropic.com/",
        modelRegistry: anthropicModels, getCredentials: () => resolveAnthropicCredentials({ env }),
      },
      {
        id: "nvidia-nim", name: "NVIDIA NIM", category: "cloud", websiteUrl: "https://www.nvidia.com/en-us/ai/", documentationUrl: "https://docs.nvidia.com/nim/",
        modelRegistry: nvidiaNimModels, getCredentials: () => resolveNvidiaNimCredentials({ env }),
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
