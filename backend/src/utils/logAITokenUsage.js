function tokenCount(value) {
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

/**
 * Log token counts returned by the provider. Never estimate or log prompt text,
 * completions, API keys, or other request secrets.
 */
export function logAIProviderTokenUsage({ provider, model, usage, requestType = "chat.completion" }) {
  const inputTokens = tokenCount(usage?.promptTokenCount ?? usage?.prompt_tokens ?? usage?.input_tokens);
  const outputTokens = tokenCount(usage?.candidatesTokenCount ?? usage?.completion_tokens ?? usage?.output_tokens);
  const reportedTotal = tokenCount(usage?.totalTokenCount ?? usage?.total_tokens);
  const totalTokens = reportedTotal ?? (
    inputTokens !== null && outputTokens !== null ? inputTokens + outputTokens : null
  );

  console.info("[AI TOKEN USAGE]", {
    provider: typeof provider === "string" && provider.trim() ? provider.trim() : "Unknown",
    model: typeof model === "string" && model.trim() ? model.trim() : "Unknown",
    requestType,
    inputTokens: inputTokens ?? "NOT_REPORTED",
    outputTokens: outputTokens ?? "NOT_REPORTED",
    totalTokens: totalTokens ?? "NOT_REPORTED",
    usageReported: inputTokens !== null || outputTokens !== null || reportedTotal !== null,
  });
}
