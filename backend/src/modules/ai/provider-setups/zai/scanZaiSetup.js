import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";

const SOURCE_FILES = [
  "utils/configuredProviderRequest.js",
  "utils/testAiProvider.js",
];

const PLACEHOLDERS = new Set([
  "your_zai_api_key",
  "your_api_key",
  "replace-me",
  "changeme",
]);

const FREE_MODEL_IDS = new Set([
  "glm-4.7-flash",
  "glm-4.5-flash",
  "glm-4.6v-flash",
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
 * Read-only Z.ai setup inventory. Secret values are never returned/logged.
 * Run from the backend directory:
 * node src/modules/ai/provider-setups/zai/scanZaiSetup.js
 */
export async function scanZaiSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const envExists = await exists(envPath);
  const env = envExists ? parse(await readFile(envPath, "utf8")) : {};

  const sourceFiles = await Promise.all(
    SOURCE_FILES.map(async (file) => ({
      file,
      detected: await exists(path.join(backendRoot, file)),
    })),
  );

  const apiKeyPresent = isConfiguredSecret(env.ZAI_API_KEY);
  const model = String(env.ZAI_MODEL || "").trim();

  return {
    setupNumber: 6,
    setupName: "Setup 6 - Z.ai (GLM)",
    provider: "Z.ai (GLM)",
    scanMode: "read-only",
    api: {
      baseUrl: "https://api.z.ai/api/paas/v4",
      chatPath: "/chat/completions",
      authentication: "Bearer API key",
      compatibility: "openai-compatible",
    },
    environment: {
      envFileFound: envExists,
      apiKey: apiKeyPresent ? "present" : "missing_or_placeholder",
      model: model || "not_set",
      modelFreeStatus: model
        ? FREE_MODEL_IDS.has(model)
          ? "listed_free_check_current_provider_pricing_before_use"
          : "not_in_known_free_model_allowlist_do_not_assume_free"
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
      explicitThinkingModeEnabled: false,
    },
    pricing: {
      knownFreeModelIds: [...FREE_MODEL_IDS],
      publicFreeRateLimits: "not_published_check_account_console",
      paymentMethodRequirement: "not_clearly_published",
      unlimitedFreeUsage: false,
    },
    safety: {
      secretValuesIncludedInReport: false,
      changedConfiguration: false,
      madeNetworkRequests: false,
      enabledProvider: false,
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
    const report = await scanZaiSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`Z.ai setup scan failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
