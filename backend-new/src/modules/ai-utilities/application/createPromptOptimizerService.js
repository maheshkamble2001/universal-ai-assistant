const LIMITS = Object.freeze({ task: 20000, context: 10000, listItem: 1000, listCount: 12, maxOutputTokens: 4000 });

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
  if (!Array.isArray(value) || value.length > LIMITS.listCount) throw promptError(`${field} must be an array with at most ${LIMITS.listCount} items.`, "PROMPT_OPTIMIZER_INVALID_INPUT");
  const seen = new Set();
  return value.map((item) => cleanText(item, field, LIMITS.listItem))
    .filter((item) => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()));
}

function estimateTokens(value) {
  return Math.ceil(value.length / 4);
}

function compileLocalPrompt({ task, context, constraints, acceptanceCriteria, outputFormat, language, maxOutputTokens }) {
  const sections = ["TASK", task];
  if (context) sections.push("CONTEXT", context);
  if (constraints.length) sections.push("CONSTRAINTS", constraints.map((item) => `- ${item}`).join("\n"));
  if (acceptanceCriteria.length) sections.push("ACCEPTANCE CRITERIA", acceptanceCriteria.map((item) => `- ${item}`).join("\n"));
  if (outputFormat) sections.push("OUTPUT FORMAT", outputFormat);
  sections.push("RESPONSE RULES",
    `- Respond in ${language === "auto" ? "the user's language" : language}.`,
    "- Be concise, but preserve all requirements and constraints.",
    "- Do not invent missing facts; ask one concise question only if essential.",
    `- Target a response of at most ${maxOutputTokens} tokens.`);
  return sections.join("\n");
}

export function createPromptOptimizerService({ taskExecutor = null, logger = null } = {}) {
  if (taskExecutor && typeof taskExecutor.execute !== "function") throw new TypeError("A valid Main AI task executor is required.");

  return Object.freeze({
    async optimize({ task, context, constraints, acceptanceCriteria, outputFormat, language = "auto", maxOutputTokens = 600, useAI = true, compactOnly = false } = {}) {
      const normalizedTask = cleanText(task, "task", LIMITS.task, { required: true });
      const normalizedContext = cleanText(context, "context", LIMITS.context);
      const normalizedConstraints = cleanList(constraints, "constraints");
      const normalizedCriteria = cleanList(acceptanceCriteria, "acceptanceCriteria");
      const normalizedFormat = cleanText(outputFormat, "outputFormat", 300);
      const normalizedLanguage = cleanText(language, "language", 30) || "auto";
      if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 64 || maxOutputTokens > LIMITS.maxOutputTokens) {
        throw promptError(`maxOutputTokens must be an integer between 64 and ${LIMITS.maxOutputTokens}.`, "PROMPT_OPTIMIZER_INVALID_TOKEN_BUDGET");
      }
      if (useAI !== true && useAI !== false) throw promptError("useAI must be a boolean.", "PROMPT_OPTIMIZER_INVALID_INPUT");\n      if (compactOnly !== true && compactOnly !== false) throw promptError("compactOnly must be a boolean.", "PROMPT_OPTIMIZER_INVALID_INPUT");

      const localPrompt = compactOnly\n        ? normalizedTask\n        : compileLocalPrompt({
        task: normalizedTask, context: normalizedContext, constraints: normalizedConstraints,
        acceptanceCriteria: normalizedCriteria, outputFormat: normalizedFormat,
        language: normalizedLanguage, maxOutputTokens,
      });
      const beforeTokens = estimateTokens(localPrompt);
      let optimizedPrompt = localPrompt;
      let mode = "local-fallback";
      let provider = null;
      let model = null;
      let usage = null;
      let fallbackReason = null;

      if (useAI && taskExecutor) {
        const aiInstruction = [
          "Rewrite the following task specification into the shortest unambiguous execution prompt.",
          "Preserve every requirement, constraint, acceptance criterion, named technology, and requested output format.",
          "Remove repetition and filler only. Never weaken, omit, or invent requirements.",
          "Return ONLY the optimized prompt. No preface, explanation, markdown code fence, or token commentary.",
          `Target downstream response budget: ${maxOutputTokens} tokens.`,
          "SPECIFICATION:",
          localPrompt,
        ].join("\n");
        try {
          const result = await taskExecutor.execute({
            prompt: aiInstruction,
            responseLanguage: normalizedLanguage,
            maxOutputTokens: Math.min(800, Math.max(64, Math.ceil(beforeTokens * 0.5))),
            thinkingLevel: "low",
          });
          const candidate = typeof result?.reply === "string" ? result.reply.trim() : "";
          if (!candidate) throw promptError("Main AI returned an empty optimized prompt.", "PROMPT_OPTIMIZER_AI_EMPTY", 502);
          if (candidate.length < localPrompt.length) {
            optimizedPrompt = candidate;
            mode = "ai";
            provider = result.provider ?? null;
            model = result.model ?? null;
            usage = result.usage ?? null;
          } else {
            fallbackReason = "AI_DID_NOT_COMPRESS_PROMPT";
          }
        } catch (error) {
          fallbackReason = error?.code || "AI_OPTIMIZATION_FAILED";
          logger?.warn?.("prompt_optimizer.ai_fallback", { code: fallbackReason });
        }
      } else if (useAI) {
        fallbackReason = "MAIN_AI_EXECUTOR_UNAVAILABLE";
      }

      return Object.freeze({
        prompt: optimizedPrompt,
        metrics: {
          characterCount: optimizedPrompt.length,
          estimatedInputTokens: estimateTokens(optimizedPrompt),
          sourceEstimatedInputTokens: beforeTokens,
          maxOutputTokens,
          compressionApplied: true,
          tokenEstimateNote: "Approximate only (characters / 4); actual token usage depends on provider, model, and language.",
        },
        optimization: {
          mode, provider, model, usage, fallbackReason,
          duplicateConstraintsRemoved: (Array.isArray(constraints) ? constraints.length : 0) - normalizedConstraints.length,
          duplicateAcceptanceCriteriaRemoved: (Array.isArray(acceptanceCriteria) ? acceptanceCriteria.length : 0) - normalizedCriteria.length,
          contextIncluded: Boolean(normalizedContext),
        },
      });
    },
  });
}
