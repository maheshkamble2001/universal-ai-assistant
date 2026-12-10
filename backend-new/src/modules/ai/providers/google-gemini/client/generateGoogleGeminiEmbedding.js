const EMBEDDINGS_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

const SUPPORTED_TASK_TYPES = new Set([
  "RETRIEVAL_QUERY",
  "RETRIEVAL_DOCUMENT",
  "SEMANTIC_SIMILARITY",
  "CLASSIFICATION",
  "CLUSTERING",
]);

export async function generateGoogleGeminiEmbedding({
  apiKey,
  model,
  text,
  taskType = "RETRIEVAL_DOCUMENT",
  outputDimensionality = 3072,
  signal,
  fetchImpl = fetch,
} = {}) {
  if (!String(apiKey ?? "").trim()) {
    const error = new Error("Google Gemini API key is not configured.");
    error.code = "GEMINI_API_KEY_MISSING";
    throw error;
  }
  if (!String(model ?? "").trim() || !String(text ?? "").trim()) {
    const error = new Error("Gemini embedding model and text are required.");
    error.code = "GEMINI_INVALID_EMBEDDING_REQUEST";
    error.status = 400;
    throw error;
  }
  if (!SUPPORTED_TASK_TYPES.has(taskType)) {
    const error = new Error("Unsupported Gemini embedding task type.");
    error.code = "GEMINI_INVALID_EMBEDDING_TASK";
    error.status = 400;
    throw error;
  }
  if (!Number.isInteger(outputDimensionality) || outputDimensionality < 1 || outputDimensionality > 3072) {
    const error = new Error("outputDimensionality must be an integer between 1 and 3072.");
    error.code = "GEMINI_INVALID_EMBEDDING_DIMENSIONS";
    error.status = 400;
    throw error;
  }

  const response = await fetchImpl(`${EMBEDDINGS_ENDPOINT}/${encodeURIComponent(model)}:embedContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality,
    }),
    signal,
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(payload?.error?.message || "Google Gemini embedding request failed.");
    error.status = response.status;
    error.code = payload?.error?.status || "GEMINI_EMBEDDING_REQUEST_FAILED";
    throw error;
  }

  const values = payload?.embedding?.values;
  if (!Array.isArray(values) || values.length === 0 || values.some((value) => !Number.isFinite(value))) {
    const error = new Error("Google Gemini returned an invalid embedding vector.");
    error.code = "GEMINI_INVALID_EMBEDDING_RESPONSE";
    error.status = 502;
    throw error;
  }

  return Object.freeze({ values, dimensions: values.length, model });
}
