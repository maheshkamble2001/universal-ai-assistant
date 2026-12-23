const PROVIDER_PRIORITY = Object.freeze({
  reasoning: ["anthropic", "deepseek", "openai", "google-gemini", "groq", "nvidia-nim"],
  coding: ["deepseek", "anthropic", "groq", "openai", "nvidia-nim", "google-gemini"],
  general: ["anthropic", "google-gemini", "groq", "openai", "deepseek", "nvidia-nim"],
});
function classifyTask(messages = []) {
  const text = messages.map((item) => String(item?.content ?? "")).join("\n").toLowerCase();
  if (/\b(code|coding|program|debug|bug|javascript|typescript|python|sql|api|function|refactor|compile|test suite)\b/.test(text)) return "coding";
  if (/\b(analy[sz]e|reason|architecture|design|compare|evaluate|strategy|trade-?off|explain why|investigate)\b/.test(text)) return "reasoning";
  return "general";
}

function safeFailure(error, providerId) {
  const statusCode = Number(error?.status ?? error?.statusCode) || null;
  const code = statusCode === 429 ? "RATE_LIMITED"
    : statusCode === 401 || statusCode === 403 ? "ACCESS_DENIED"
      : statusCode === 404 ? "MODEL_UNAVAILABLE"
        : statusCode >= 500 ? "PROVIDER_UNAVAILABLE"
          : String(error?.code ?? "PROVIDER_REQUEST_FAILED").slice(0, 80);
  return { providerId, code, statusCode, message: String(error?.message ?? "Provider request failed.")
    .replace(/(api[_ -]?key|authorization|bearer|token|secret)(\s*[:=]\s*)[^\s,;]+/gi, "$1$2[REDACTED]")
    .slice(0, 240) };
}

const TEXT_CAPABILITIES = new Set(["chat-completion", "chat", "reasoning", "generation", "coding", "code-generation", "analysis"]);
const UNAVAILABLE_MODEL_STATUSES = new Set(["RESTRICTED_FOR_NEW_PROJECTS", "VERIFY_API_ID", "NOT_AVAILABLE_IN_GEMINI_DEVELOPER_API"]);

function capabilityScore(model, taskType) {
  const preference = taskType === "coding"
    ? ["code-generation", "coding", "reasoning", "chat-completion", "chat", "generation", "analysis"]
    : taskType === "reasoning"
      ? ["reasoning", "analysis", "chat-completion", "chat", "generation", "coding", "code-generation"]
      : ["chat-completion", "chat", "generation", "reasoning", "analysis", "coding", "code-generation"];
  const capability = String(model.capability ?? "").trim().toLowerCase();
  return preference.indexOf(capability) < 0 ? preference.length : preference.indexOf(capability);
}

function candidateModels(registry, providerIds, taskType, includeRegisteredProviders = false, eligibleModels = null) {
  const models = registry.listModels();
  const registeredIds = includeRegisteredProviders && typeof registry.listProviders === "function"
    ? registry.listProviders().map((provider) => String(provider.id ?? "").trim().toLowerCase()).filter(Boolean)
    : [];
  const orderedProviderIds = [...new Set([...providerIds, ...registeredIds])];
  const eligibleKeys = Array.isArray(eligibleModels)
    ? new Set(eligibleModels.map((item) => `${String(item.providerId).toLowerCase()}:${String(item.modelKey)}`))
    : null;
  return orderedProviderIds.map((providerId) => {
    const model = models
      .filter((item) => (!eligibleKeys || eligibleKeys.has(`${providerId}:${String(item.key)}`))
        && item.providerId === providerId
        && TEXT_CAPABILITIES.has(String(item.capability ?? "").trim().toLowerCase())
        && (!Number.isInteger(item.maxOutputTokens) || item.maxOutputTokens >= 64)
        && !UNAVAILABLE_MODEL_STATUSES.has(item.status))
      .sort((left, right) => capabilityScore(left, taskType) - capabilityScore(right, taskType))[0];
    return model ? {
      providerId,
      modelKey: model.key,
      modelId: model.modelId,
      capability: model.capability,
      maxOutputTokens: model.maxOutputTokens,
    } : null;
  }).filter(Boolean);
}

export function createAIOrchestrator({
  registry,
  mainProviderId = "anthropic",
  timeoutMs = 300_000,
  resolveEligibleModels = null,
  resolveUnhealthyProviders = null,
  logger = console,
} = {}) {
  if (!registry || typeof registry.listModels !== "function" || typeof registry.executeModel !== "function") {
    throw new TypeError("AI provider registry with listModels() and executeModel() is required.");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) throw new TypeError("timeoutMs must be positive.");
  if (resolveEligibleModels !== null && typeof resolveEligibleModels !== "function") throw new TypeError("resolveEligibleModels must be a function.");
  if (resolveUnhealthyProviders !== null && typeof resolveUnhealthyProviders !== "function") throw new TypeError("resolveUnhealthyProviders must be a function.");

  async function invoke(candidate, input) {
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = Object.assign(new Error("AI provider request timed out."), { name: "TimeoutError", code: "AI_PROVIDER_TIMEOUT" });
          controller.abort(error);
          reject(error);
        }, timeoutMs);
      });
      return await Promise.race([
        registry.executeModel(candidate.providerId, candidate.modelKey, { ...input, signal: controller.signal }),
        timeout,
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return Object.freeze({
    classifyTask,
    async execute({ mode = "main", messages, maxOutputTokens = 2048, thinkingLevel = "medium", chatAIActivity = false, actorUserId = null, requestId = null } = {}) {
      if (!Array.isArray(messages) || messages.length === 0) throw new TypeError("messages must be a non-empty array.");
      const safeMode = ["main", "auto", "all"].includes(mode) ? mode : "main";
      const taskType = classifyTask(messages);
      const priorities = safeMode === "main" ? [mainProviderId] : PROVIDER_PRIORITY[taskType];
      const eligibilityResult = safeMode !== "main" && resolveEligibleModels
        ? await resolveEligibleModels()
        : null;
      const eligible = safeMode !== "main" && resolveEligibleModels
        ? (Array.isArray(eligibilityResult) ? eligibilityResult : [])
        : null;
      let candidates = candidateModels(registry, priorities, taskType, safeMode !== "main", eligible);
      if (!candidates.length) {
        throw Object.assign(new Error("No supported AI provider models are registered for this task."), { code: "AI_NO_ELIGIBLE_PROVIDER", statusCode: 503 });
      }

      let healthSkippedProviders = [];
      if (resolveUnhealthyProviders) {
        try {
          const unhealthy = await resolveUnhealthyProviders(candidates);
          const unhealthyIds = new Set(Array.isArray(unhealthy)
            ? unhealthy.map((item) => String(item).trim().toLowerCase()).filter(Boolean)
            : []);
          healthSkippedProviders = candidates
            .filter((candidate) => unhealthyIds.has(candidate.providerId))
            .map((candidate) => candidate.providerId);
          candidates = candidates.filter((candidate) => !unhealthyIds.has(candidate.providerId));
        } catch (error) {
          logger.warn?.("ai.orchestrator.provider_health_unavailable", {
            code: error?.code || "PROVIDER_HEALTH_READ_FAILED",
            message: String(error?.message || "Provider health data is unavailable.").slice(0, 200),
          });
        }
      }
      if (!candidates.length) {
        throw Object.assign(new Error("All eligible AI providers are currently unhealthy according to provider health checks."), {
          code: "AI_NO_HEALTHY_PROVIDER", statusCode: 503, skippedProviders: healthSkippedProviders,
        });
      }

      const input = { messages, maxOutputTokens, thinkingLevel, chatAIActivity, actorUserId, requestId };

      if (safeMode === "all") {
        if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 64) {
          throw Object.assign(new Error("maxOutputTokens must be an integer of at least 64."), { code: "AI_INVALID_TOKEN_BUDGET", statusCode: 400 });
        }
        // The existing token budget is shared by all provider generations and
        // the optional synthesis call; it is not multiplied by provider count.
        const providerCount = Math.min(candidates.length, Math.floor(maxOutputTokens / 64));
        const selectedCandidates = candidates.slice(0, providerCount);
        const budgetSkippedProviders = candidates.slice(providerCount).map((item) => item.providerId);
        const remainingAfterMinimumProviderBudgets = maxOutputTokens - (providerCount * 64);
        const mainCandidate = selectedCandidates.find((candidate) => candidate.providerId === mainProviderId);
        const synthesisModelLimit = Number.isInteger(mainCandidate?.maxOutputTokens)
          ? mainCandidate.maxOutputTokens
          : Number.MAX_SAFE_INTEGER;
        const synthesisBudget = mainCandidate && synthesisModelLimit >= 64 && remainingAfterMinimumProviderBudgets >= 64
          ? Math.min(remainingAfterMinimumProviderBudgets, Math.max(64, Math.floor(maxOutputTokens * 0.25)), synthesisModelLimit)
          : 0;
        const providerBudgetPool = maxOutputTokens - synthesisBudget;
        const baseProviderBudget = Math.floor(providerBudgetPool / providerCount);
        const providerBudgetRemainder = providerBudgetPool % providerCount;
        const providerBudgets = selectedCandidates.map((candidate, index) => {
          const sharedAllocation = baseProviderBudget + (index < providerBudgetRemainder ? 1 : 0);
          return {
            providerId: candidate.providerId,
            modelKey: candidate.modelKey,
            maxOutputTokens: Number.isInteger(candidate.maxOutputTokens)
              ? Math.min(sharedAllocation, candidate.maxOutputTokens)
              : sharedAllocation,
          };
        });
        const settled = await Promise.allSettled(selectedCandidates.map((candidate, index) => invoke(candidate, {
          ...input,
          maxOutputTokens: providerBudgets[index].maxOutputTokens,
        })));
        const successful = settled.flatMap((result, index) => result.status === "fulfilled"
          ? [{ ...result.value, modelKey: selectedCandidates[index].modelKey }]
          : []);
        const failures = settled.flatMap((result, index) => result.status === "rejected"
          ? [safeFailure(result.reason, selectedCandidates[index].providerId)]
          : []);
        if (!successful.length) {
          throw Object.assign(new Error("All configured AI providers failed to complete the request."), {
            code: "AI_ALL_PROVIDERS_FAILED", statusCode: 503, failures,
          });
        }
        let finalReply;
        let aggregation = "deterministic";
        let synthesisFailure = null;
        if (synthesisBudget >= 64 && mainCandidate && successful.some((item) => item.providerId === mainProviderId)) {
          try {
            const synthesisMessages = [
              ...messages,
              { role: "user", content: [
                "Synthesize the following independent AI responses into one accurate, concise answer.",
                "Resolve contradictions where possible, preserve useful differences, and do not invent facts.",
                ...successful.map((item) => `[ ${item.providerId}/${item.modelKey} ]\\n${item.reply}`),
              ].join("\\n\\n") },
            ];
            const synthesis = await invoke(mainCandidate, {
              ...input,
              messages: synthesisMessages,
              maxOutputTokens: synthesisBudget,
            });
            finalReply = synthesis.reply;
            aggregation = "main-ai-synthesis";
          } catch (error) {
            synthesisFailure = safeFailure(error, mainCandidate.providerId);
            finalReply = successful.map((item) => `[${item.providerId}]\\n${item.reply}`).join("\\n\\n");
          }
        } else {
          finalReply = successful.map((item) => `[${item.providerId}]\\n${item.reply}`).join("\\n\\n");
        }
        return Object.freeze({
          provider: "Multi-provider consensus",
          providerId: "all",
          model: successful.map((item) => item.model).filter(Boolean).join(", "),
          reply: finalReply,
          usage: null,
          routing: Object.freeze({
            mode: safeMode,
            taskType,
            aggregation,
            outputTokenBudget: maxOutputTokens,
            providerBudgets: Object.freeze(providerBudgets),
            synthesisOutputTokenBudget: synthesisBudget,
            allocatedOutputTokens: providerBudgets.reduce((total, item) => total + item.maxOutputTokens, 0) + synthesisBudget,
            healthSkippedProviders: Object.freeze(healthSkippedProviders),
            budgetSkippedProviders: Object.freeze(budgetSkippedProviders),
            providersUsed: successful.map((item) => ({ providerId: item.providerId, modelKey: item.modelKey })),
            failures,
            synthesisFailure,
          }),
        });
      }
      const attempts = [];
      const failures = [];
      for (const candidate of candidates) {
        try {
          const result = await invoke(candidate, input);
          return Object.freeze({
            ...result,
            routing: Object.freeze({
              mode: safeMode, taskType,
              selectedProvider: candidate.providerId,
              healthSkippedProviders: Object.freeze(healthSkippedProviders),
              selectedModelCapability: candidate.capability,
              attemptedProviders: [...attempts, candidate.providerId],
              fallbackUsed: attempts.length > 0,
              failures,
            }),
          });
        } catch (error) {
          attempts.push(candidate.providerId);
          failures.push(safeFailure(error, candidate.providerId));
          if (safeMode === "main") {
            throw Object.assign(new Error(safeFailure(error, candidate.providerId).message), {
              code: error?.code || "AI_MAIN_PROVIDER_FAILED",
              statusCode: Number(error?.statusCode) || 503,
              providerId: candidate.providerId,
            });
          }
        }
      }
      throw Object.assign(new Error("No available AI provider could complete the request."), {
        code: "AI_PROVIDER_FALLBACK_EXHAUSTED", statusCode: 503,
        attemptedProviders: attempts,
        failures,
      });
    },
  });
}
