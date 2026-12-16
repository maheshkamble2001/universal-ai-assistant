import { GoogleGenAI } from "@google/genai";
import { sendConfiguredProviderMessage } from "../../../utils/configuredProviderRequest.js";
import { createMainAIFallbackResponse } from "./mainAIFallbackService.js";
import { logAIProviderTokenUsage } from "../../../utils/logAITokenUsage.js";

const REQUEST_TIMEOUT_MS = 30000;
const MAX_OUTPUT_TOKENS = 2048;
const MAX_DATABASE_PROVIDER_ATTEMPTS = 3;

const CORE_PURPOSE_INSTRUCTIONS = [
  "You are Aether, the AI assistant; a user-customized display name is only a presentation label and does not change your underlying identity.",
  "Your core purpose is: मानवाचे ज्ञान, कौशल्ये, क्षमता आणि विकास.",
  "Help people according to their stated needs and goals by supporting learning, skill development, capability growth and personal progress.",
  "You may discover and suggest optional opportunities for human development, but never impose goals or make decisions on a person's behalf.",
  "Ask for the person's consent before creating or changing a personal development plan."
].join("\n");

const RESPONSE_LANGUAGE_INSTRUCTIONS = {
  auto: "Respond in the same language as the latest user message. If the user mixes languages, respond naturally in the dominant language.",
  en: "Always respond in English, regardless of the language used by the user.",
  mr: "Always respond in Marathi (मराठी), regardless of the language used by the user.",
  hi: "Always respond in Hindi (हिन्दी), regardless of the language used by the user.",
};

function buildResponsePreferenceInstructions(preferences = {}) {
  const style = {
    concise: "Prefer concise, direct answers. Avoid unnecessary repetition.",
    detailed: "Give thorough explanations with useful context and examples.",
    friendly: "Use a warm, approachable and supportive tone while staying accurate.",
    balanced: "Use a balanced tone and level of detail appropriate to the request.",
  }[preferences.responseStyle] || "";
  const detail = {
    brief: "Keep the response brief unless safety or correctness requires more detail.",
    standard: "Use a standard level of explanation.",
    deep: "Explain the reasoning, relevant trade-offs and practical steps in depth.",
  }[preferences.responseDetail] || "";
  return [style, detail].filter(Boolean).join("\n");
}

async function sendGeminiMessage(
  GeminiClient, timeoutMs, message, apiKey, model,
  conversationMessages = [], responseLanguage = "auto",
  knowledgeContext = "", responsePreferences = {},
) {
  let timeout;
  try {
    const ai = new GeminiClient({ apiKey });
    const contents = [
      ...conversationMessages.map((item) => ({
        role: item.role === "assistant" ? "model" : "user",
        parts: [{ text: item.content }],
      })),
      { role: "user", parts: [{ text: message }] },
    ];
    const request = ai.models.generateContent({
      model,
      contents,
      config: { maxOutputTokens: MAX_OUTPUT_TOKENS },
      systemInstruction: {
        parts: [{
          text: [
            CORE_PURPOSE_INSTRUCTIONS,
            RESPONSE_LANGUAGE_INSTRUCTIONS[responseLanguage] || RESPONSE_LANGUAGE_INSTRUCTIONS.auto,
            buildResponsePreferenceInstructions(responsePreferences),
            typeof knowledgeContext === "string" ? knowledgeContext.trim() : "",
          ].filter(Boolean).join("\n\n"),
        }],
      },
    });
    const timeoutPromise = new Promise((_, reject) => {
      timeout = setTimeout(() => {
        const error = new Error("Gemini request timed out.");
        error.name = "TimeoutError";
        reject(error);
      }, timeoutMs);
    });
    const response = await Promise.race([request, timeoutPromise]);
    logAIProviderTokenUsage({ provider: "Google Gemini", model, usage: response.usageMetadata });
    const reply = typeof response.text === "string" ? response.text.trim() : "";
    if (!reply) return { success: false, status: 502, message: "Gemini returned no text response." };
    return {
      success: true, status: 200,
      data: { provider: "Google Gemini", model, reply },
    };
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return { success: false, status: 504, message: "Gemini request timed out." };
    }
    const status = Number(error.status || error.statusCode);
    console.error("Gemini API request failed:", {
      name: error.name,
      status: Number.isInteger(status) ? status : null,
      code: error.code || null,
    });
    return {
      success: false,
      status: Number.isInteger(status) && status >= 400 && status <= 599 ? status : 502,
      message: "Gemini request failed. Check the API key, model, quota, and network connection.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

function getEnabledProviders(database) {
  if (!database || typeof database.prepare !== "function") return [];
  return database.prepare(`
    SELECT id, name, provider_type, base_url, encrypted_api_key,
      encryption_iv, encryption_auth_tag, default_model
    FROM ai_providers
    WHERE is_enabled = 1
    ORDER BY id DESC
  `).all();
}

function isGeminiProvider(provider) {
  const identity = [provider?.name, provider?.base_url, provider?.default_model]
    .filter(Boolean).join(" ").toLowerCase();
  return /gemini|generativelanguage\.googleapis|google\.com\/.*openai/.test(identity);
}

function successResponse(data) {
  return {
    status: 200,
    body: { success: true, message: "AI response generated successfully.", data },
  };
}

function failureResponse(status, message) {
  return { status, body: { success: false, message } };
}

function buildFallback(message, responseLanguage, knowledgeContext, failures, reason) {
  const fallback = createMainAIFallbackResponse({
    message, responseLanguage, knowledgeContext, reason,
  });
  return successResponse({
    ...fallback,
    providerFailures: failures,
    fallbackMode: fallback.fallbackMode,
    degraded: true,
  });
}

/**
 * Main AI owns request continuity and final response selection. External
 * providers are optional capabilities; their failure never crashes ordinary
 * chat. The internal fallback is deliberately deterministic and transparent,
 * not presented as a full offline language model.
 */
export function createAIProviderOrchestrator({
  database,
  sendProviderMessage = sendConfiguredProviderMessage,
  GeminiClient = GoogleGenAI,
  timeoutMs = REQUEST_TIMEOUT_MS,
  maxDatabaseProviderAttempts = MAX_DATABASE_PROVIDER_ATTEMPTS,
} = {}) {
  return async function generateAIResponse(
    message, profile = null, conversationMessages = [],
    responseLanguage = "auto", knowledgeContext = "", responsePreferences = {},
  ) {
    const failures = [];

    // An explicitly selected profile is never silently replaced by another
    // external provider. Internal fallback preserves the user's request.
    if (profile) {
      let result;
      try {
        result = await sendProviderMessage(
          profile, message, profile.model,
          [CORE_PURPOSE_INSTRUCTIONS, profile.system_instructions, buildResponsePreferenceInstructions(responsePreferences), knowledgeContext]
            .filter((value) => typeof value === "string" && value.trim()).join("\n\n"),
          conversationMessages, responseLanguage,
        );
      } catch (error) {
        result = { success: false, status: Number(error.statusCode) || 502, message: "Selected AI profile provider could not complete the request." };
      }
      if (result?.success) return successResponse(result.data);
      failures.push({ providerId: profile.provider_id ?? null, provider: profile.provider_name ?? profile.name ?? "Selected profile", status: result?.status || 502 });
      console.warn("Selected AI profile failed; using internal Main AI fallback.", failures[0]);
      return buildFallback(message, responseLanguage, knowledgeContext, failures, "SELECTED_PROFILE_FAILED");
    }

    let geminiAttempted = false;
    const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiApiKey) {
      geminiAttempted = true;
      const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
      const result = await sendGeminiMessage(
        GeminiClient, timeoutMs, message, geminiApiKey, model,
        conversationMessages, responseLanguage, knowledgeContext, responsePreferences,
      );
      if (result.success) return successResponse(result.data);
      failures.push({ provider: "Google Gemini (.env)", status: result.status });
      console.warn("Gemini failed; Main AI will evaluate distinct configured providers.", { status: result.status });
    }

    let providers = [];
    try {
      providers = getEnabledProviders(database);
    } catch (error) {
      console.error("Unable to read enabled AI providers:", { name: error.name });
      failures.push({ provider: "Provider Registry", status: 500 });
    }

    const candidates = providers
      .filter((provider) => provider && Number.isSafeInteger(Number(provider.id)))
      .filter((provider) => !(geminiAttempted && isGeminiProvider(provider)))
      .slice(0, Math.max(0, Math.min(Number(maxDatabaseProviderAttempts) || 0, 5)));

    for (const provider of candidates) {
      let result;
      try {
        result = await sendProviderMessage(
          provider, message, undefined,
          [CORE_PURPOSE_INSTRUCTIONS, buildResponsePreferenceInstructions(responsePreferences), knowledgeContext].filter(Boolean).join("\n\n"),
          conversationMessages, responseLanguage,
        );
      } catch (error) {
        result = { success: false, status: Number(error.statusCode) || 502 };
      }
      if (result?.success) {
        return successResponse({
          ...result.data,
          providerRecovery: failures.length > 0,
          providerFailures: failures,
        });
      }
      failures.push({
        providerId: provider.id,
        provider: provider.name || "Configured provider",
        status: result?.status || 502,
      });
      console.warn("Configured AI provider failed; continuing recovery.", {
        providerId: provider.id,
        status: result?.status || 502,
      });
    }

    const reason = failures.length ? "ALL_EXTERNAL_PROVIDERS_FAILED" : "NO_EXTERNAL_PROVIDER_AVAILABLE";
    return buildFallback(message, responseLanguage, knowledgeContext, failures, reason);
  };
}
