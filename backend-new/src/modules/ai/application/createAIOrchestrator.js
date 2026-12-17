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
        && !UNAVAILABLE_MODEL_STATUSES.has(item.status))
      .sort((left, right) => capabilityScore(left, taskType) - capabilityScore(right, taskType))[0];
    return model ? {
      providerId,
      modelKey: model.key,
      modelId: model.modelId,
      capability: model.capability,
    } : null;
  }).filter(Boolean);
}

export function createAIOrchestrator({ registry, mainProviderId = "anthropic", timeoutMs = 300_000, resolveEligibleModels = null } = {}) {
  if (!registry || typeof registry.listModels !== "function" || typeof registry.executeModel !== "function") {
    throw new TypeError("AI provider registry with listModels() and executeModel() is required.");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) throw new TypeError("timeoutMs must be positive.");
  if (resolveEligibleModels !== null && typeof resolveEligibleModels !== "function") throw new TypeError("resolveEligibleModels must be a function.");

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
      const candidates = candidateModels(registry, priorities, taskType, safeMode !== "main", eligible);
      if (!candidates.length) {
        throw Object.assign(new Error("No supported AI provider models are registered for this task."), { code: "AI_NO_ELIGIBLE_PROVIDER", statusCode: 503 });
      }
      const input = { messages, maxOutputTokens, thinkingLevel, chatAIActivity, actorUserId, requestId };

      if (safeMode === "all") {
        const settled = await Promise.allSettled(candidates.map((candidate) => invoke(candidate, input)));
        const successful = settled.flatMap((result, index) => result.status === "fulfilled"
          ? [{ ...result.value, modelKey: candidates[index].modelKey }]
          : []);
        const failures = settled.flatMap((result, index) => result.status === "rejected"
          ? [safeFailure(result.reason, candidates[index].providerId)]
          : []);
        if (!successful.length) {
          throw Object.assign(new Error("All configured AI providers failed to complete the request."), {
            code: "AI_ALL_PROVIDERS_FAILED", statusCode: 503, failures,
          });
        }
        let finalReply;
        let aggregation = "deterministic";
        let synthesisFailure = null;
        const mainCandidate = candidates.find((candidate) => candidate.providerId === mainProviderId);
        if (mainCandidate && successful.some((item) => item.providerId === mainProviderId)) {
          try {
            const synthesisMessages = [
              ...messages,
              { role: "user", content: [
                "Synthesize the following independent AI responses into one accurate, concise answer.",
                "Resolve contradictions where possible, preserve useful differences, and do not invent facts.",
                ...successful.map((item) => `[ ${item.providerId}/${item.modelKey} ]\n${item.reply}`),
              ].join("\n\n") },
            ];
            const synthesis = await invoke(mainCandidate, { ...input, messages: synthesisMessages });
            finalReply = synthesis.reply;
            aggregation = "main-ai-synthesis";
          } catch (error) {
            synthesisFailure = safeFailure(error, mainCandidate.providerId);
            finalReply = successful.map((item) => `[${item.providerId}]\n${item.reply}`).join("\n\n");
          }
        } else {
          finalReply = successful.map((item) => `[${item.providerId}]\n${item.reply}`).join("\n\n");
        }
        return Object.freeze({
          provider: "Multi-provider consensus",
          providerId: "all",
          model: successful.map((item) => item.model).filter(Boolean).join(", "),
          reply: finalReply,
          usage: null,
          routing: Object.freeze({
            mode: safeMode, taskType, aggregation,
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
