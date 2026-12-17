import {
  AI_UTILITY_LIMITS,
  AI_UTILITY_SCOPES,
  getAIUtilityCatalog,
  getAIUtilityDefinition,
} from "../domain/utilityCatalog.js";

function utilityError(message, code, statusCode) {
  return Object.assign(new Error(message), { code, statusCode });
}

function normalizeConversation(messages) {
  if (!Array.isArray(messages) || messages.length > AI_UTILITY_LIMITS.maxConversationMessages) {
    throw utilityError("Conversation history is invalid or too long.", "AI_UTILITY_INVALID_HISTORY", 400);
  }
  return messages.map((item, index) => {
    const role = item?.role === "assistant" || item?.role === "user" ? item.role : null;
    const content = typeof item?.content === "string" ? item.content.trim() : "";
    if (!role || !content || content.length > AI_UTILITY_LIMITS.maxConversationMessageLength) {
      throw utilityError(`Conversation message ${index + 1} is invalid.`, "AI_UTILITY_INVALID_HISTORY", 400);
    }
    return { role, content };
  });
}

function assertActor(scope, actor) {
  if (!actor || !Number.isSafeInteger(Number(actor.userId)) || Number(actor.userId) < 1) {
    throw utilityError("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
  }
  if (scope === AI_UTILITY_SCOPES.ADMIN && actor.isMasterAdmin !== true) {
    throw utilityError("Master Admin access is required.", "MASTER_ADMIN_REQUIRED", 403);
  }
}

export function createAIUtilityService({ taskExecutor, activityService = null } = {}) {
  if (!taskExecutor || typeof taskExecutor.execute !== "function") {
    throw new TypeError("A provider-independent task executor is required.");
  }

  return Object.freeze({
    getCatalog(scope) {
      return getAIUtilityCatalog(scope);
    },

    async execute({ scope, utilityKey, actor, input, conversationMessages = [], responseLanguage = "auto", mode = "main", onProgress = null, profileInstructions = "", preferredProviderId = null, preferredModelKey = null, requestId = null } = {}) {
      const definition = getAIUtilityDefinition(scope, utilityKey);
      if (!definition) throw utilityError("Unknown utility for the requested scope.", "AI_UTILITY_NOT_FOUND", 404);
      assertActor(scope, actor);
      if (definition.key === "prompt-optimizer") {
        throw utilityError("Use POST /ai/utilities/optimize-prompt for AI-powered prompt optimization.", "PROMPT_OPTIMIZER_USE_DEDICATED_ENDPOINT", 400);
      }
      if (typeof input !== "string" || !input.trim() || input.trim().length > AI_UTILITY_LIMITS.maxInputLength) {
        throw utilityError(`Input must contain between 1 and ${AI_UTILITY_LIMITS.maxInputLength} characters.`, "AI_UTILITY_INVALID_INPUT", 400);
      }
      if (!AI_UTILITY_LIMITS.responseLanguages.includes(responseLanguage)) {
        throw utilityError("Unsupported response language.", "AI_UTILITY_INVALID_LANGUAGE", 400);
      }

      const selectedMode = scope === AI_UTILITY_SCOPES.ADMIN ? mode : "main";
      if (!["main", "auto", "all"].includes(selectedMode)) {
        throw utilityError("Unsupported Main AI execution mode.", "AI_UTILITY_INVALID_MODE", 400);
      }

      const recordChatEvent = async (action, outcome, details = {}) => {
        if (scope !== AI_UTILITY_SCOPES.CHAT || !activityService?.record) return;
        try {
          await activityService.record({
            actorUserId: actor?.userId ?? null,
            actorType: "AI",
            module: "AI",
            action,
            entityType: "chat_ai_utility",
            outcome,
            requestId,
            details: { utilityKey: definition.key, ...details },
          });
        } catch { /* audit must not change Chat AI execution */ }
      };
      const history = normalizeConversation(conversationMessages);
      const prompt = [
        `Utility role: ${scope === AI_UTILITY_SCOPES.ADMIN ? "Admin AI Utility" : "Chat AI Utility"}`,
        `Utility: ${definition.name}`,
        `Purpose: ${definition.description}`,
        "Specialized instructions:",
        definition.instruction,
        ...(profileInstructions ? ["Active AI Profile instructions:", profileInstructions] : []),
        "User task and supplied context:",
        input.trim(),
        "Execution boundaries:",
        "- You are providing analysis and task assistance only.",
        "- Do not claim to access files, databases, providers, or external systems unless tools supplied that access.",
        "- Do not claim code, configuration, or data has been changed.",
        "- Do not reveal secrets or hidden reasoning.",
        "- Return a clear, actionable result.",
      ].join("\n\n");

      await recordChatEvent("ai.chat.utility.execution_started", "STARTED");
      let result;
      try {
        result = await taskExecutor.execute({
        taskType: definition.key,
        utilityScope: scope,
        prompt,
        conversationMessages: history,
        responseLanguage,
        mode: selectedMode,
        actor: { userId: Number(actor.userId), roleId: Number(actor.roleId) },
        onProgress,
        preferredProviderId,
        preferredModelKey,
        requestId,
        });
      } catch (error) {
        await recordChatEvent("ai.chat.utility.execution_failed", "FAILURE", { code: error?.code || "AI_UTILITY_EXECUTION_FAILED" });
        throw error;
      }
      if (!result || typeof result.reply !== "string" || !result.reply.trim()) {
        await recordChatEvent("ai.chat.utility.execution_failed", "FAILURE", { code: "AI_UTILITY_EMPTY_RESULT" });
        throw utilityError("The selected AI task executor returned an empty result.", "AI_UTILITY_EMPTY_RESULT", 502);
      }

      await recordChatEvent("ai.chat.utility.execution_completed", "SUCCESS", { provider: result.provider ?? null, model: result.model ?? null });
      return {
        utility: { key: definition.key, name: definition.name, scope },
        result: {
          reply: result.reply.trim(),
          provider: result.provider ?? null,
          model: result.model ?? null,
          usage: result.usage ?? null,\n          ...(result.estimatedCost ? { estimatedCost: result.estimatedCost } : {}),
          ...(result.completion ? { completion: result.completion } : {}),
          ...(result.routing ? { routing: result.routing } : {}),
        },
      };
    },
  });
}
