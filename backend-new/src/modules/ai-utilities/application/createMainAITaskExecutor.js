/**
 * Adapter boundary between the utility systems and Main AI.
 * Utility services depend on this contract, not on a specific provider SDK.
 * The underlying Main AI provider can later be replaced by the dynamic model router
 * without changing Admin or Chat utility behavior.
 */
export function createMainAITaskExecutor({ mainAIService } = {}) {
  if (!mainAIService || typeof mainAIService.generate !== "function") {
    throw new TypeError("Main AI service is required.");
  }

  return Object.freeze({
    async execute({ prompt, conversationMessages = [], responseLanguage = "auto" } = {}) {
      const result = await mainAIService.generate({
        message: prompt,
        conversationMessages,
        responseLanguage,
      });
      return {
        reply: result.reply,
        provider: result.provider ?? null,
        model: result.model ?? null,
        usage: result.usage ?? null,
      };
    },
  });
}
