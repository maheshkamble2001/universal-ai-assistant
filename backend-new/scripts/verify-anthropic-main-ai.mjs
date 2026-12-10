import { createMainAIService, resolveMainAIConfig } from "../src/modules/ai/application/createMainAIService.js";

const config = resolveMainAIConfig();
if (!config.configured) {
  console.error("Anthropic Main AI is not configured. Add ANTHROPIC_API_KEY to backend-new/.env.");
  process.exitCode = 1;
} else {
  const startedAt = Date.now();
  try {
    const result = await createMainAIService().generate({
      message: "Reply with exactly: ANTHROPIC_MAIN_AI_OK",
      responseLanguage: "en",
      maxOutputTokens: 128,
      thinkingLevel: "low",
    });
    console.log(JSON.stringify({
      success: true,
      provider: result.provider,
      providerId: result.providerId,
      model: result.model,
      latencyMs: Date.now() - startedAt,
      usage: result.usage,
      responseReceived: Boolean(result.reply),
    }, null, 2));
  } catch (error) {
    console.error(JSON.stringify({
      success: false,
      code: error?.code || "AI_REQUEST_FAILED",
      statusCode: error?.statusCode || null,
      message: error?.message || "Anthropic Main AI live test failed.",
      latencyMs: Date.now() - startedAt,
    }, null, 2));
    process.exitCode = 1;
  }
}
