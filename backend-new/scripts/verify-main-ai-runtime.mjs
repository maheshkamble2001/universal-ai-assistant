import { createAIOrchestrator } from "../src/modules/ai/application/createAIOrchestrator.js";
import { createDefaultAIProviderRegistry } from "../src/modules/ai/infrastructure/createDefaultAIProviderRegistry.js";
import { createMainAIService } from "../src/modules/ai/application/createMainAIService.js";

const allowedModes = new Set(["main", "auto", "all"]);
const mode = String(process.argv[2] || "main").trim().toLowerCase();
if (!allowedModes.has(mode)) {
  console.error("Usage: npm run verify:main-ai-runtime -- <main|auto|all>");
  process.exit(2);
}

const runtimeRegistry = createDefaultAIProviderRegistry();
const configuredProviders = runtimeRegistry.listProviders().filter((provider) => provider.configured);
const configuredIds = new Set(configuredProviders.map((provider) => provider.id));
const configuredModels = runtimeRegistry.listModels({ configuredOnly: true });
if (!configuredModels.length) {
  console.error("No provider API credentials are configured in backend-new/.env.");
  process.exit(1);
}
if (mode === "main" && !configuredIds.has("anthropic")) {
  console.error("Main mode requires ANTHROPIC_API_KEY in backend-new/.env.");
  process.exit(1);
}

const registry = Object.freeze({
  listProviders: () => configuredProviders,
  listModels: () => configuredModels,
  executeModel: (providerId, modelKey, input) => runtimeRegistry.executeModel(providerId, modelKey, input),
});
const orchestrator = createAIOrchestrator({ registry });
const mainAI = createMainAIService({ orchestrator });
const startedAt = Date.now();

try {
  const result = await mainAI.generate({
    message: "Reply with exactly: MAIN_AI_RUNTIME_OK",
    responseLanguage: "en",
    maxOutputTokens: 128,
    thinkingLevel: "low",
    mode,
  });
  console.log(JSON.stringify({
    success: true,
    mode,
    provider: result.provider,
    providerId: result.providerId,
    model: result.model,
    providersUsed: result.routing?.providersUsed?.map((item) => item.providerId) ?? [result.providerId],
    aggregation: result.routing?.aggregation ?? null,
    failures: result.routing?.failures ?? [],
    synthesisFailure: result.routing?.synthesisFailure ?? null,
    usage: result.usage ?? null,
    latencyMs: Date.now() - startedAt,
    responseReceived: Boolean(result.reply),
    responseMatchesProbe: result.reply?.includes("MAIN_AI_RUNTIME_OK") ?? false,
  }, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    success: false,
    mode,
    code: error?.code || "AI_REQUEST_FAILED",
    statusCode: error?.statusCode || null,
    message: String(error?.message || "Main AI runtime verification failed.").slice(0, 300),
    latencyMs: Date.now() - startedAt,
  }, null, 2));
  process.exitCode = 1;
}
