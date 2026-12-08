const INTERACTIONS_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";

export async function generateGoogleGeminiInteraction({
  apiKey,
  model,
  input,
  signal,
  maxOutputTokens,
  thinkingLevel = "low",
  fetchImpl = fetch,
} = {}) {
  if (!String(apiKey ?? "").trim()) {
    const error = new Error("Google Gemini API key is not configured.");
    error.code = "GEMINI_API_KEY_MISSING";
    throw error;
  }
  if (!String(model ?? "").trim() || !String(input ?? "").trim()) {
    const error = new Error("Gemini model and input are required.");
    error.code = "GEMINI_INVALID_REQUEST";
    error.status = 400;
    throw error;
  }

  const generationConfig = {};
  if (Number.isInteger(maxOutputTokens)) generationConfig.max_output_tokens = maxOutputTokens;
  if (["minimal", "low", "medium", "high"].includes(thinkingLevel)) generationConfig.thinking_level = thinkingLevel;
  const body = { model, input };
  if (Object.keys(generationConfig).length) body.generation_config = generationConfig;

  const response = await fetchImpl(INTERACTIONS_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(body),
    signal,
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(payload?.error?.message || "Google Gemini request failed.");
    error.status = response.status;
    error.code = payload?.error?.status || "GEMINI_INTERACTIONS_REQUEST_FAILED";
    throw error;
  }

  const text = (payload?.steps ?? [])
    .filter((step) => step?.type === "model_output")
    .flatMap((step) => step?.content ?? [])
    .filter((item) => item?.type === "text")
    .map((item) => item?.text ?? "")
    .join("")
    .trim();

  if (payload?.status !== "completed" || !text) {
    const error = new Error("Google Gemini interaction did not return a completed text response.");
    error.code = payload?.status === "incomplete" ? "GEMINI_OUTPUT_TOKEN_LIMIT_REACHED" : "GEMINI_EMPTY_INTERACTION";
    error.status = 502;
    throw error;
  }

  return Object.freeze({ text, interactionId: payload.id ?? null, status: payload.status, usage: payload.usage ?? null });
}
