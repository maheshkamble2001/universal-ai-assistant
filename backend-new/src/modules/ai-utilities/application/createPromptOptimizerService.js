const LIMITS = Object.freeze({
  task: 6000,
  context: 10000,
  listItem: 1000,
  listCount: 12,
  maxOutputTokens: 4000,
});

function promptError(message, code, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

function cleanText(value, field, maxLength, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) throw promptError(`${field} is required.`, "PROMPT_OPTIMIZER_INVALID_INPUT");
    return "";
  }
  if (typeof value !== "string") throw promptError(`${field} must be a string.`, "PROMPT_OPTIMIZER_INVALID_INPUT");
  const cleaned = value.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/[\t ]+/g, " ").trim()).filter(Boolean).join("\n").trim();
  if (required && !cleaned) throw promptError(`${field} is required.`, "PROMPT_OPTIMIZER_INVALID_INPUT");
  if (cleaned.length > maxLength) throw promptError(`${field} exceeds the ${maxLength} character limit.`, "PROMPT_OPTIMIZER_INPUT_TOO_LARGE");
  return cleaned;
}

function cleanList(value, field) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > LIMITS.listCount) {
    throw promptError(`${field} must be an array with at most ${LIMITS.listCount} items.`, "PROMPT_OPTIMIZER_INVALID_INPUT");
  }
  const seen = new Set();
  return value.map((item) => cleanText(item, field, LIMITS.listItem))
    .filter((item) => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()));
}

function estimateTokens(text) {
  // Conservative heuristic only; actual tokenization varies by model and language.
  return Math.ceil(text.length / 4);
}

export function createPromptOptimizerService() {
  return Object.freeze({
    optimize({ task, context, constraints, acceptanceCriteria, outputFormat, language = "auto", maxOutputTokens = 1200 } = {}) {
      const normalizedTask = cleanText(task, "task", LIMITS.task, { required: true });
      const normalizedContext = cleanText(context, "context", LIMITS.context);
      const normalizedConstraints = cleanList(constraints, "constraints");
      const normalizedCriteria = cleanList(acceptanceCriteria, "acceptanceCriteria");
      const normalizedFormat = cleanText(outputFormat, "outputFormat", 300);
      const normalizedLanguage = cleanText(language, "language", 30) || "auto";

      if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 64 || maxOutputTokens > LIMITS.maxOutputTokens) {
        throw promptError(`maxOutputTokens must be an integer between 64 and ${LIMITS.maxOutputTokens}.`, "PROMPT_OPTIMIZER_INVALID_TOKEN_BUDGET");
      }

      const sections = [
        "TASK",
        normalizedTask,
      ];
      if (normalizedContext) sections.push("CONTEXT", normalizedContext);
      if (normalizedConstraints.length) sections.push("CONSTRAINTS", normalizedConstraints.map((item) => `- ${item}`).join("\n"));
      if (normalizedCriteria.length) sections.push("ACCEPTANCE CRITERIA", normalizedCriteria.map((item) => `- ${item}`).join("\n"));
      if (normalizedFormat) sections.push("OUTPUT FORMAT", normalizedFormat);
      sections.push(
        "RESPONSE RULES",
        `- Respond in ${normalizedLanguage === "auto" ? "the user's language" : normalizedLanguage}.`,
        "- Be direct and concise; include only information needed to complete the task.",
        "- Preserve every stated requirement and constraint; do not invent missing facts.",
        "- If a critical detail is missing, ask one concise clarification instead of guessing.",
        `- Keep the response within approximately ${maxOutputTokens} output tokens.`,
      );

      const prompt = sections.join("\n");
      return Object.freeze({
        prompt,
        metrics: {
          characterCount: prompt.length,
          estimatedInputTokens: estimateTokens(prompt),
          maxOutputTokens,
          compressionApplied: true,
          tokenEstimateNote: "Approximate only (characters / 4); actual token usage depends on provider, model, and language.",
        },
        optimization: {
          duplicateConstraintsRemoved: (Array.isArray(constraints) ? constraints.length : 0) - normalizedConstraints.length,
          duplicateAcceptanceCriteriaRemoved: (Array.isArray(acceptanceCriteria) ? acceptanceCriteria.length : 0) - normalizedCriteria.length,
          contextIncluded: Boolean(normalizedContext),
        },
      });
    },
  });
}
