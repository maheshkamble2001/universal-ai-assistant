import { resolveOutputTokenBudget } from "../../ai/application/tokenBudgetPolicy.js";

const RESTRICTED = new Set(["RESTRICTED_FOR_NEW_PROJECTS", "VERIFY_API_ID", "NOT_AVAILABLE_IN_GEMINI_DEVELOPER_API"]);
const TIER_COST = Object.freeze({ free: 0, economy: 1, "low-cost": 1, low_cost: 1, standard: 2, premium: 3 });

function classify(prompt, history) {
  const text = [prompt, ...history.map((item) => item.content)].join("\n").toLowerCase();
  const codingIntent = /\b(code|coding|debug|refactor|javascript|typescript|python|sql|api|function|compile)\b/.test(text)
    || ["कोड", "प्रोग्राम", "बग", "दुरुस्त", "फंक्शन", "एपीआय", "एपीआई", "डेटाबेस", "क्वेरी", "डिबग"].some((term) => text.includes(term));
  if (codingIntent) return "coding";
  const reasoningIntent = /\b(analy[sz]e|reason|architecture|compare|evaluate|strategy|trade-?off|investigate)\b/.test(text)
    || ["विश्लेषण", "तुलना", "आर्किटेक्चर", "समजावून", "स्पष्टीकरण", "रणनीती", "मूल्यमापन", "कसे काम", "का होते"].some((term) => text.includes(term));
  if (reasoningIntent) return "reasoning";
  return "general";
}

function safeStatus(error) {
  return Number(error?.status ?? error?.statusCode) || null;
}

function rankCandidates(candidates, usageSummary, taskType) {
  const usage = new Map();
  for (const provider of usageSummary?.providers || []) {
    for (const model of provider.models || []) usage.set(provider.providerId + ":" + model.modelKey, model);
  }
  return candidates.map((model) => {
    const tier = String(model.tier ?? "").toLowerCase();
    const cost = Object.hasOwn(TIER_COST, tier) ? TIER_COST[tier] : 2;
    const metrics = usage.get(model.providerId + ":" + model.key);
    const requests = Number(metrics?.requests) || 0;
    const failures = Number(metrics?.failed) || 0;
    const rateLimited = Number(metrics?.rateLimited) || 0;
    const failureRatio = requests ? failures / requests : 0;
    const rateLimitRatio = requests ? rateLimited / requests : 0;
    const latency = Number(metrics?.averageLatencyMs);
    const latencyPenalty = Number.isFinite(latency) ? Math.min(latency / 5000, 2) : 0.25;
    const capabilityPenalty = taskType === "reasoning" && model.capability !== "reasoning" ? 0.35
      : taskType === "coding" && !["chat-completion", "reasoning"].includes(model.capability) ? 0.5 : 0;
    return { model, score: cost * 3 + failureRatio * 8 + rateLimitRatio * 12 + latencyPenalty + capabilityPenalty };
  }).sort((a, b) => a.score - b.score).map((entry) => entry.model);
}

export function createChatAIDynamicTaskExecutor({ fallbackExecutor, registry, telemetry, promptOptimizerService = null, activityService = null, enabled = false } = {}) {
  if (!fallbackExecutor || typeof fallbackExecutor.execute !== "function") throw new TypeError("Chat AI fallback task executor is required.");
  if (enabled && (!registry || typeof registry.listModels !== "function" || typeof registry.executeModel !== "function")) {
    throw new TypeError("Dynamic Chat AI selection requires an AI provider registry.");
  }

  return Object.freeze({
    async execute({ prompt, conversationMessages = [], responseLanguage = "auto", maxOutputTokens = undefined, thinkingLevel = "low", onProgress = null, preferredProviderId = null, preferredModelKey = null, actor = null, requestId = null } = {}) {
      const reportProgress = async (progress, stage) => { if (typeof onProgress === "function") { try { await onProgress({ progress, stage }); } catch { /* progress is best-effort */ } } };
      const audit = async (action, outcome, details = {}) => { if (!activityService?.record) return; try { await activityService.record({ actorUserId: actor?.userId ?? null, actorType: "AI", module: "AI", action, entityType: "ai_model_routing", outcome, requestId, details }); } catch { /* audit must not change generation outcome */ } };
      if (!enabled && (preferredProviderId || preferredModelKey)) {
        throw Object.assign(new Error("Selected AI Profiles require Chat AI dynamic model selection to be enabled."), { code: "AI_PROFILE_ROUTING_DISABLED", statusCode: 503 });
      }
      if (!enabled) return fallbackExecutor.execute({ prompt, conversationMessages, responseLanguage, maxOutputTokens, thinkingLevel, onProgress, chatAIActivity: true, actorUserId: actor?.userId ?? null, requestId });

      const taskPrompt = typeof prompt === "string" ? prompt.trim() : "";
      if (!taskPrompt) return fallbackExecutor.execute({ prompt, conversationMessages, responseLanguage, maxOutputTokens, thinkingLevel, onProgress, chatAIActivity: true, actorUserId: actor?.userId ?? null, requestId });
      await reportProgress(12, "Understanding chat request");

      const history = Array.isArray(conversationMessages) ? conversationMessages : [];
      const taskType = classify(taskPrompt, history);
      await reportProgress(28, "Selecting a suitable AI model");
      const candidates = registry.listModels({ configuredOnly: true }).filter((model) =>
        ["chat-completion", "reasoning", "generation"].includes(model.capability)
        && !RESTRICTED.has(model.status));
      if (!candidates.length) {
        if (preferredProviderId || preferredModelKey) {
          await audit("ai.provider.model.selection_failed", "FAILURE", { taskType, reason: "PREFERRED_MODEL_UNAVAILABLE" });
          throw Object.assign(new Error("The selected AI Profile provider/model is not currently available."), { code: "AI_PROFILE_MODEL_UNAVAILABLE", statusCode: 503 });
        }
        await audit("ai.provider.fallback.used", "SUCCESS", { taskType, failedAttempts: 0, reason: "NO_CONFIGURED_CHAT_MODELS" });
        return fallbackExecutor.execute({ prompt, conversationMessages, responseLanguage, maxOutputTokens, thinkingLevel, onProgress, chatAIActivity: true, actorUserId: actor?.userId ?? null, requestId });
      }

      let usageSummary = null;
      try { usageSummary = await telemetry?.getSummary?.({ days: 7 }); } catch { /* ranking continues without telemetry */ }
      const eligibleCandidates = candidates.filter((model) =>
        (!preferredProviderId || model.providerId === preferredProviderId)
        && (!preferredModelKey || model.key === preferredModelKey)
      );
      if ((preferredProviderId || preferredModelKey) && !eligibleCandidates.length) {
        await audit("ai.provider.model.selection_failed", "FAILURE", { taskType, reason: "PREFERRED_MODEL_NOT_ELIGIBLE" });
        throw Object.assign(new Error("The selected AI Profile provider/model is not currently available."), { code: "AI_PROFILE_MODEL_UNAVAILABLE", statusCode: 503 });
      }
      const ranked = rankCandidates(eligibleCandidates, usageSummary, taskType);
      const language = responseLanguage === "mr" ? "Reply in Marathi."
        : responseLanguage === "hi" ? "Reply in Hindi."
          : responseLanguage === "en" ? "Reply in English."
            : "Reply in the same language as the user.";
      const messages = [
        { role: "system", content: language },
        ...history,
        { role: "user", content: taskPrompt },
      ];
      const failures = [];
      await reportProgress(45, "Preparing provider request");
      for (let candidateIndex = 0; candidateIndex < ranked.length; candidateIndex += 1) {
        const candidate = ranked[candidateIndex];
        await reportProgress(55 + Math.round((candidateIndex / ranked.length) * 30), `Generating with ${candidate.providerId}`);
        try {
          const candidateBudget = resolveOutputTokenBudget({
            prompt: taskPrompt,
            requestedMaxOutputTokens: maxOutputTokens,
            modelMaxOutputTokens: candidate.maxOutputTokens ?? 4000,
          });
          const result = await registry.executeModel(candidate.providerId, candidate.key, {
            messages, maxOutputTokens: candidateBudget.allocatedTokens, thinkingLevel, actorUserId: actor?.userId ?? null, requestId, chatAIActivity: true,
          });
          return {
            reply: result.reply,
            provider: result.provider ?? candidate.providerId,
            model: result.model ?? candidate.modelId ?? candidate.key,
            usage: result.usage ?? null,\n            ...(result.estimatedCost ? { estimatedCost: result.estimatedCost } : {}),
            ...(result.completion ? { completion: result.completion } : {}),
            routing: { mode: "chat-dynamic", taskType, selectedProvider: candidate.providerId, selectedModel: candidate.key, fallbackUsed: failures.length > 0, failures },
          };
        } catch (error) {
          failures.push({ providerId: candidate.providerId, modelKey: candidate.key, statusCode: safeStatus(error), code: error?.status === 429 || error?.statusCode === 429 ? "RATE_LIMITED" : String(error?.code || "PROVIDER_FAILED").slice(0, 80) });
        }
      }
      if (preferredProviderId || preferredModelKey) {
        throw Object.assign(new Error("The selected AI Profile provider/model failed. Choose another profile or try again later."), { code: "AI_PROFILE_PROVIDER_FAILED", statusCode: 502 });
      }
      await audit("ai.provider.fallback.used", "SUCCESS", { taskType, failedAttempts: failures.length, reason: "ALL_CANDIDATES_FAILED" });
      await reportProgress(90, "Using Main AI fallback");
      return fallbackExecutor.execute({ prompt, conversationMessages, responseLanguage, maxOutputTokens, thinkingLevel, onProgress, chatAIActivity: true, actorUserId: actor?.userId ?? null, requestId });
    },
  });
}
