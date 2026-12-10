import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";

const SOURCE_FILES = [
  "src/utils/configuredProviderRequest.js",
  "src/utils/testAiProvider.js",
];

const PLACEHOLDERS = new Set([
  "your_cohere_api_key",
  "your_api_key",
  "replace-me",
  "changeme",
]);

const DOCUMENTED_MODEL_IDS = new Set([
  "command-a-plus-05-2026",
]);

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function isConfiguredSecret(value) {
  const normalized = String(value || "").trim();
  return Boolean(
    normalized &&
    !PLACEHOLDERS.has(normalized.toLowerCase()) &&
    !normalized.toLowerCase().includes("your_") &&
    !normalized.toLowerCase().includes("replace-with"),
  );
}

/**
 * Read-only Cohere setup inventory. Secret values are never returned/logged.
 * Run from the backend directory:
 * node src/modules/ai/provider-setups/cohere/scanCohereSetup.js
 */
export async function scanCohereSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const envExists = await exists(envPath);
  const env = envExists ? parse(await readFile(envPath, "utf8")) : {};

  const sourceFiles = await Promise.all(
    SOURCE_FILES.map(async (file) => ({
      file,
      detected: await exists(path.join(backendRoot, file)),
    })),
  );

  const apiKeyPresent = isConfiguredSecret(env.COHERE_API_KEY);
  const model = String(env.COHERE_MODEL || "").trim();

  return {
    setupNumber: 7,
    setupName: "Setup 7 - Cohere",
    provider: "Cohere",
    scanMode: "read-only",
    api: {
      baseUrl: "https://api.cohere.ai/compatibility/v1",
      chatPath: "/chat/completions",
      authentication: "Bearer Cohere Trial / Evaluation API key",
      compatibility: "openai-compatible",
    },
    environment: {
      envFileFound: envExists,
      apiKey: apiKeyPresent ? "present" : "missing_or_placeholder",
      model: model || "not_set",
      modelDocumentationStatus: model
        ? DOCUMENTED_MODEL_IDS.has(model)
          ? "documented_example_recheck_current_catalog"
          : "not_in_documented_example_set_check_cohere_model_docs"
        : "not_selected",
    },
    integration: {
      transport: "generic OpenAI-compatible provider transport",
      sourceFiles,
      sourceDetected: sourceFiles.some((item) => item.detected),
    },
    status: {
      codeDetected: sourceFiles.some((item) => item.detected),
      environmentKeyPresent: apiKeyPresent,
      databaseProviderConfiguration: "not_inspected",
      connectionTested: false,
      chatTested: false,
      genericModelsEndpointVerified: false,
      reasoningEffortSentByCurrentTransport: false,
      visionToolsAndStructuredOutputWired: false,
    },
    pricing: {
      classification: "FREE_TRIAL",
      trialCallsPerMonth: 1000,
      chatRequestsPerMinutePerModel: 20,
      productionOrCommercialUseAllowedForTrialKey: false,
      productionKeyIsPaid: true,
      unlimitedFreeUsage: false,
    },
    safety: {
      secretValuesIncludedInReport: false,
      changedConfiguration: false,
      madeNetworkRequests: false,
      enabledProvider: false,
      productionKeyConfigured: false,
      paidFallbackConfigured: false,
    },
    scannedAt: new Date().toISOString(),
  };
}

const invokedPath = process.argv[1]
  ? pathToFileURL(path.resolve(process.argv[1])).href
  : null;

if (invokedPath === import.meta.url) {
  try {
    const report = await scanCohereSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`Cohere setup scan failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
