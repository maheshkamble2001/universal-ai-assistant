import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";

const SOURCE_FILES = [
  "utils/configuredProviderRequest.js",
  "utils/testAiProvider.js",
];

const PLACEHOLDERS = new Set([
  "your_openrouter_api_key",
  "your_api_key",
  "replace-me",
  "changeme",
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
 * Read-only OpenRouter setup inventory. Secret values are never returned/logged.
 * Run from the backend directory:
 * node src/modules/ai/provider-setups/openrouter/scanOpenRouterSetup.js
 */
export async function scanOpenRouterSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const envExists = await exists(envPath);
  const env = envExists ? parse(await readFile(envPath, "utf8")) : {};

  const sourceFiles = await Promise.all(
    SOURCE_FILES.map(async (file) => ({
      file,
      detected: await exists(path.join(backendRoot, file)),
    })),
  );

  const apiKeyPresent = isConfiguredSecret(env.OPENROUTER_API_KEY);
  const model = String(env.OPENROUTER_MODEL || "").trim();

  return {
    setupNumber: 3,
    setupName: "Setup 3 - OpenRouter",
    provider: "OpenRouter",
    scanMode: "read-only",
    api: {
      baseUrl: "https://openrouter.ai/api/v1",
      chatPath: "/chat/completions",
      modelsPath: "/models",
      compatibility: "openai-compatible",
    },
    environment: {
      envFileFound: envExists,
      apiKey: apiKeyPresent ? "present" : "missing_or_placeholder",
      model: model || "not_set",
      modelFreeStatus: model
        ? "must_be_verified_against_current_openrouter_pricing"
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
    },
    pricing: {
      freeModelsAvailable: true,
      freeModelIdsMustBeVerified: true,
      freeVariantSuffix: ":free",
      freeRouterModelId: "openrouter/free",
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
    const report = await scanOpenRouterSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`OpenRouter setup scan failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
