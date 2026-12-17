/**
 * Provider-independent adapter between utility services and Main AI.
 */
export function createMainAITaskExecutor({ mainAIService } = {}) {
  if (!mainAIService || typeof mainAIService.generate !== "function") {
    throw new TypeError("Main AI service is required.");
  }

  return Object.freeze({
    async execute({ prompt, conversationMessages = [], responseLanguage = "auto", maxOutputTokens = undefined, thinkingLevel = "low", mode = "main", onProgress = null, chatAIActivity = false, actorUserId = null, requestId = null } = {}) {
      const result = await mainAIService.generate({
        message: prompt,
        conversationMessages,
        responseLanguage,
        maxOutputTokens,
        thinkingLevel,
        mode,
        onProgress,
        chatAIActivity,
        actorUserId,
        requestId,
      });
      return {
        reply: result.reply,
        provider: result.provider ?? null,
        model: result.model ?? null,
        usage: result.usage ?? null,
        ...(result.estimatedCost ? { estimatedCost: result.estimatedCost } : {}),
        ...(result.completion ? { completion: result.completion } : {}),
        ...(result.routing ? { routing: result.routing } : {}),
      };
    },
  });
}
