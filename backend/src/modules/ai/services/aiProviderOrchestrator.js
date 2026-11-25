import { GoogleGenAI } from "@google/genai";
import { sendConfiguredProviderMessage } from "../../../utils/configuredProviderRequest.js";

const REQUEST_TIMEOUT_MS = 30000;
const MAX_OUTPUT_TOKENS = 2048;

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
  GeminiClient,
  timeoutMs,
  message,
  apiKey,
  model,
  conversationMessages = [],
  responseLanguage = "auto",
  knowledgeContext = "",
  responsePreferences = {},
) {
  let timeout;

  try {
    const ai = new GeminiClient({ apiKey });

    const contents = [
      ...conversationMessages.map((item) => ({
        role: item.role === "assistant" ? "model" : "user",
        parts: [{ text: item.content }],
      })),
      {
        role: "user",
        parts: [{ text: message }],
      },
    ];

    const request = ai.models.generateContent({
      model,
      contents,
      config: {
        maxOutputTokens: MAX_OUTPUT_TOKENS,
      },
      systemInstruction: {
        parts: [
          {
            text: [
              RESPONSE_LANGUAGE_INSTRUCTIONS[responseLanguage] || RESPONSE_LANGUAGE_INSTRUCTIONS.auto,
              buildResponsePreferenceInstructions(responsePreferences),
              typeof knowledgeContext === "string" ? knowledgeContext.trim() : "",
            ].filter(Boolean).join("\n\n"),
          },
        ],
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
    const reply = typeof response.text === "string" ? response.text.trim() : "";

    if (!reply) {
      return {
        success: false,
        status: 502,
        message: "Gemini returned no text response.",
      };
    }

    return {
      success: true,
      status: 200,
      data: {
        provider: "Google Gemini",
        model,
        reply,
      },
    };
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return {
        success: false,
        status: 504,
        message: "Gemini request timed out.",
      };
    }

    console.error("Gemini API request failed:", {
      name: error.name,
      status: error.status || error.statusCode || null,
      code: error.code || null,
    });

    return {
      success: false,
      status: 502,
      message:
        "Gemini request failed. Check the API key, model, quota, and network connection.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

function getEnabledProvider(database) {
  return database
    .prepare(
      `
      SELECT
        id,
        name,
        provider_type,
        base_url,
        encrypted_api_key,
        encryption_iv,
        encryption_auth_tag,
        default_model
      FROM ai_providers
      WHERE is_enabled = 1
      ORDER BY id DESC
      LIMIT 1
      `,
    )
    .get();
}

function successResponse(data) {
  return {
    status: 200,
    body: {
      success: true,
      message: "AI response generated successfully.",
      data,
    },
  };
}

function failureResponse(status, message) {
  return {
    status,
    body: {
      success: false,
      message,
    },
  };
}

/**
 * Creates an AI response orchestrator with injectable dependencies.
 * Dependency injection keeps provider routing testable without live APIs or
 * access to the application's real SQLite database.
 */
export function createAIProviderOrchestrator({
  database,
  sendProviderMessage = sendConfiguredProviderMessage,
  GeminiClient = GoogleGenAI,
  timeoutMs = REQUEST_TIMEOUT_MS,
} = {}) {
  return async function generateAIResponse(
    message,
    profile = null,
    conversationMessages = [],
    responseLanguage = "auto",
    knowledgeContext = "",
    responsePreferences = {},
  ) {
    // An explicitly selected profile must use only its configured provider.
    if (profile) {
      const result = await sendProviderMessage(
        profile,
        message,
        profile.model,
        [profile.system_instructions, buildResponsePreferenceInstructions(responsePreferences), knowledgeContext].filter((value) => typeof value === "string" && value.trim()).join("\n\n"),
        conversationMessages,
        responseLanguage,
      );

      if (!result.success) {
        console.error("Selected AI profile request failed:", {
          profileId: profile.id,
          providerId: profile.provider_id,
          model: profile.model,
          status: result.status,
          message: result.message,
        });

        return failureResponse(result.status, result.message);
      }

      return successResponse(result.data);
    }

    // Preserve the existing default behavior and Gemini-to-provider fallback.
    let geminiError = null;
    const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

    if (geminiApiKey) {
      const model =
        process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

      const result = await sendGeminiMessage(
        GeminiClient,
        timeoutMs,
        message,
        geminiApiKey,
        model,
        conversationMessages,
        responseLanguage,
        knowledgeContext,
        responsePreferences,
      );

      if (result.success) {
        return successResponse(result.data);
      }

      geminiError = result;
      console.warn("Gemini failed; trying the configured database provider.");
    }

    const provider = getEnabledProvider(database);

    if (!provider) {
      return failureResponse(
        geminiError?.status || 400,
        geminiError?.message ||
          "No AI provider is configured. Configure Gemini in backend/.env or enable an AI provider in the admin panel.",
      );
    }

    const result = await sendProviderMessage(
      provider,
      message,
      undefined,
      [buildResponsePreferenceInstructions(responsePreferences), knowledgeContext].filter(Boolean).join("\n\n"),
      conversationMessages,
      responseLanguage,
    );

    if (!result.success) {
      return failureResponse(result.status, result.message);
    }

    return successResponse(result.data);
  };
}

