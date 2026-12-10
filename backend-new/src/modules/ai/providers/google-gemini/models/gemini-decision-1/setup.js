const DECISIONS_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/decisions";
const MODEL_ID = "gemini-decision-1";
const QUESTION_TYPES = new Set(["noul", "choice", "score"]);
const MAX_QUESTIONS = 1000;

function createDecisionError(message, code, statusCode, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = code;
  if (statusCode) error.statusCode = statusCode;
  return error;
}

function resolveApiKey(env) {
  return [
    env.GEMINI_API_KEY,
    env.GOOGLE_API_KEY,
    env.GOOGLE_GENAI_API_KEY,
  ].map((value) => String(value ?? "").trim()).find(Boolean) ?? null;
}

function validateQuestions(questions) {
  if (!questions || typeof questions !== "object" || Array.isArray(questions)) {
    throw createDecisionError("questions must be an object.", "GEMINI_DECISION_INVALID_QUESTIONS", 400);
  }
  const entries = Object.entries(questions);
  if (entries.length < 1 || entries.length > MAX_QUESTIONS) {
    throw createDecisionError(
      `questions must contain between 1 and ${MAX_QUESTIONS} entries.`,
      "GEMINI_DECISION_INVALID_QUESTIONS",
      400,
    );
  }

  for (const [name, question] of entries) {
    if (!name.trim() || !question || typeof question !== "object" || Array.isArray(question)) {
      throw createDecisionError("Each question must have a name and a question definition.", "GEMINI_DECISION_INVALID_QUESTION", 400);
    }
    if (!QUESTION_TYPES.has(question.type)) {
      throw createDecisionError(
        `Question "${name}" type must be noul, choice, or score.`,
        "GEMINI_DECISION_INVALID_QUESTION",
        400,
      );
    }
    if (typeof question.instructions !== "string" || !question.instructions.trim()) {
      throw createDecisionError(
        `Question "${name}" requires non-empty instructions.`,
        "GEMINI_DECISION_INVALID_QUESTION",
        400,
      );
    }
    if (question.type === "choice") {
      const criteria = question.criteria;
      const count = criteria && typeof criteria === "object"
        ? Object.keys(criteria).length
        : 0;
      if (count < 2 || count > 255) {
        throw createDecisionError(
          `Choice question "${name}" requires 2 to 255 criteria.`,
          "GEMINI_DECISION_INVALID_QUESTION",
          400,
        );
      }
    }
    if (question.type === "score" && (!Array.isArray(question.criteria) || question.criteria.length < 2)) {
      throw createDecisionError(
        `Score question "${name}" requires an ordered criteria array with at least 2 entries.`,
        "GEMINI_DECISION_INVALID_QUESTION",
        400,
      );
    }
  }
}

export const GEMINI_DECISION_1_MODEL_ID = MODEL_ID;
export const GEMINI_DECISION_1_MAX_QUESTIONS = MAX_QUESTIONS;

export function createGeminiDecision1Setup({
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = 60_000,
} = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) {
    throw new TypeError("timeoutMs must be a positive number.");
  }

  const apiKey = resolveApiKey(env);

  async function decide({ input, questions } = {}) {
    if (!apiKey) {
      throw createDecisionError(
        "Gemini Decision 1 is not configured. Add GEMINI_API_KEY to backend-new environment.",
        "GEMINI_API_KEY_MISSING",
        503,
      );
    }
    if (typeof input !== "string" && !(Array.isArray(input) && input.length > 0) &&
        !(input && typeof input === "object")) {
      throw createDecisionError(
        "input must be non-empty text or a supported Gemini multimodal input.",
        "GEMINI_DECISION_INVALID_INPUT",
        400,
      );
    }
    if (typeof input === "string" && !input.trim()) {
      throw createDecisionError("input cannot be empty.", "GEMINI_DECISION_INVALID_INPUT", 400);
    }
    validateQuestions(questions);

    const controller = new AbortController();
    let timeoutHandle;
    try {
      const timeout = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => {
          controller.abort();
          reject(createDecisionError("Gemini Decision 1 request timed out.", "GEMINI_DECISION_TIMEOUT", 504));
        }, timeoutMs);
      });

      const request = (async () => {
        const response = await fetchImpl(DECISIONS_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({ model: MODEL_ID, input, questions }),
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw createDecisionError(
            payload?.error?.message || "Google Gemini Decisions API request failed.",
            payload?.error?.status || "GEMINI_DECISION_REQUEST_FAILED",
            response.status,
          );
        }
        if (!payload?.answers || typeof payload.answers !== "object") {
          throw createDecisionError(
            "Gemini Decision 1 returned an invalid decisions response.",
            "GEMINI_DECISION_INVALID_RESPONSE",
            502,
          );
        }

        return Object.freeze({
          model: MODEL_ID,
          answers: payload.answers,
          usage: payload.usage ?? null,
        });
      })();

      return await Promise.race([request, timeout]);
    } catch (error) {
      if (error?.code && error?.statusCode) throw error;
      if (error?.name === "AbortError") {
        throw createDecisionError("Gemini Decision 1 request timed out.", "GEMINI_DECISION_TIMEOUT", 504, error);
      }
      throw createDecisionError(
        "Gemini Decision 1 request could not be completed.",
        "GEMINI_DECISION_REQUEST_FAILED",
        502,
        error,
      );
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }
  }

  return Object.freeze({
    getStatus() {
      return Object.freeze({
        provider: "Google Gemini",
        providerId: "google-gemini",
        model: MODEL_ID,
        configured: Boolean(apiKey),
        credentialSource: apiKey ? "environment" : null,
        capabilities: Object.freeze(["noul", "choice", "score"]),
        inputModalities: Object.freeze(["text", "image", "audio", "video", "pdf"]),
        maxQuestions: MAX_QUESTIONS,
      });
    },

    decide,

    async testConnection() {
      const result = await decide({
        input: "The connection test message is available.",
        questions: {
          connection_test: {
            type: "noul",
            instructions: "Is the provided text a connection test message?",
          },
        },
      });
      return Object.freeze({
        connected: true,
        provider: "Google Gemini",
        model: MODEL_ID,
        answers: result.answers,
        usage: result.usage,
      });
    },
  });
}

export default createGeminiDecision1Setup;
