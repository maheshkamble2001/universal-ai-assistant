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
import { createOllamaModelRegistry, resolveOllamaCredentials } from "../providers/ollama/utility.js";
import { createAIProviderRegistry } from "../application/createAIProviderRegistry.js";

/**
 * The default runtime registry currently includes the provider setups that
 * are available in backend-new. New providers can be registered without changing
 * the provider-independent registry implementation.
 */
export function createDefaultAIProviderRegistry({ env = process.env, groqClient, GroqClient, GeminiClient, openAIClient, deepSeekClient, anthropicClient, nvidiaNimClient, ollamaClient, credentialResolver = null, rateLimitTelemetry = null } = {}) {
  const googleGeminiModels = createGoogleGeminiModelRegistry({ env, GeminiClient, credentialResolver });
  const groqModels = createGroqModelRegistry({ env, client: groqClient, GroqClient, credentialResolver, onRateLimitHeaders: rateLimitTelemetry?.record });
  const openAIModels = createOpenAIModelRegistry({ env, client: openAIClient, credentialResolver });
  const deepSeekModels = createDeepSeekModelRegistry({ env, client: deepSeekClient, credentialResolver });
  const anthropicModels = createAnthropicModelRegistry({ env, client: anthropicClient, credentialResolver });
  const nvidiaNimModels = createNvidiaNimModelRegistry({ env, client: nvidiaNimClient, credentialResolver });
  const ollamaModels = createOllamaModelRegistry({ env, client: ollamaClient });

  const resolveCredentialStatus = (providerId, envNames, environmentResolver) => async () => {
    if (!credentialResolver) return environmentResolver({ env });
    const credential = await credentialResolver.resolve(providerId, envNames);
    return Object.freeze({
      configured: Boolean(credential?.value),
      credentialSource: credential?.source ?? null,
    });
  };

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
        resolveCredentials: resolveCredentialStatus("google-gemini", ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_API_KEY"], resolveGoogleGeminiCredentials),
      },
      {
        id: "openai", name: "OpenAI", category: "cloud", websiteUrl: "https://openai.com/", documentationUrl: "https://platform.openai.com/docs",
        modelRegistry: openAIModels, getCredentials: () => resolveOpenAICredentials({ env }), resolveCredentials: resolveCredentialStatus("openai", ["OPENAI_API_KEY"], resolveOpenAICredentials),
      },
      {
        id: "deepseek", name: "DeepSeek", category: "cloud", websiteUrl: "https://www.deepseek.com/", documentationUrl: "https://api-docs.deepseek.com/",
        modelRegistry: deepSeekModels, getCredentials: () => resolveDeepSeekCredentials({ env }), resolveCredentials: resolveCredentialStatus("deepseek", ["DEEPSEEK_API_KEY"], resolveDeepSeekCredentials),
      },
      {
        id: "anthropic", name: "Anthropic Claude", category: "cloud", websiteUrl: "https://www.anthropic.com/", documentationUrl: "https://docs.anthropic.com/",
        modelRegistry: anthropicModels, getCredentials: () => resolveAnthropicCredentials({ env }), resolveCredentials: resolveCredentialStatus("anthropic", ["ANTHROPIC_API_KEY"], resolveAnthropicCredentials),
      },
      {
        id: "nvidia-nim", name: "NVIDIA NIM", category: "cloud", websiteUrl: "https://www.nvidia.com/en-us/ai/", documentationUrl: "https://docs.nvidia.com/nim/",
        modelRegistry: nvidiaNimModels, getCredentials: () => resolveNvidiaNimCredentials({ env }), resolveCredentials: resolveCredentialStatus("nvidia-nim", ["NVIDIA_API_KEY", "NVIDIA_NIM_API_KEY"], resolveNvidiaNimCredentials),
      },
      {
        id: "ollama", name: "Ollama (Local)", category: "local", websiteUrl: "https://ollama.com/", documentationUrl: "https://docs.ollama.com/",
        modelRegistry: ollamaModels, getCredentials: () => resolveOllamaCredentials({ env }), resolveCredentials: async () => resolveOllamaCredentials({ env }),
      },
      {
        id: "groq",
        name: "Groq",
        category: "cloud",
        websiteUrl: "https://groq.com/",
        documentationUrl: "https://console.groq.com/docs",
        modelRegistry: groqModels,
        getCredentials: () => resolveGroqCredentials({ env }),
        resolveCredentials: resolveCredentialStatus("groq", ["GROQ_API_KEY"], resolveGroqCredentials),
      },
    ],
  });
}
