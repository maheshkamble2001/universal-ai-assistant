import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";

const SOURCE_FILES = [
  "src/utils/configuredProviderRequest.js",
  "src/utils/testAiProvider.js",
];

const PLACEHOLDERS = new Set([
  "your_groq_api_key",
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
 * Read-only Groq setup inventory. Secret values are never returned or logged.
 * Run from the backend directory:
 * node src/modules/ai/provider-setups/groq/scanGroqSetup.js
 */
export async function scanGroqSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const envExists = await exists(envPath);
  const env = envExists ? parse(await readFile(envPath, "utf8")) : {};

  const sourceFiles = await Promise.all(
    SOURCE_FILES.map(async (file) => ({
      file,
      detected: await exists(path.join(backendRoot, file)),
    })),
  );

  const apiKeyPresent = isConfiguredSecret(env.GROQ_API_KEY);
  const model = String(env.GROQ_MODEL || "").trim();

  return {
    setupNumber: 2,
    setupName: "Setup 2 - GroqCloud",
    provider: "GroqCloud",
    scanMode: "read-only",
    api: {
      baseUrl: "https://api.groq.com/openai/v1",
      chatPath: "/chat/completions",
      modelsPath: "/models",
      compatibility: "openai-compatible",
    },
    environment: {
      envFileFound: envExists,
      apiKey: apiKeyPresent ? "present" : "missing_or_placeholder",
      model: model || "not_set",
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
      freeTierAvailable: "account_and_model_dependent",
      modelFreeStatus: "must_be_verified_in_Groq_Console",
      unlimitedFreeUsage: false,
    },
    safety: {
      secretValuesIncludedInReport: false,
      changedConfiguration: false,
      madeNetworkRequests: false,
      enabledProvider: false,
    },
    scannedAt: new Date().toISOString(),
  };
}

const invokedPath = process.argv[1]
  ? pathToFileURL(path.resolve(process.argv[1])).href
  : null;

if (invokedPath === import.meta.url) {
  try {
    const report = await scanGroqSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`Groq setup scan failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
