import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";

const SOURCE_FILES = [
  "utils/configuredProviderRequest.js",
  "utils/testAiProvider.js",
];

const PLACEHOLDERS = new Set([
  "your_cloudflare_api_token",
  "your_api_token",
  "your_account_id",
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

function isConfiguredValue(value, kind) {
  const normalized = String(value || "").trim();
  if (!normalized || PLACEHOLDERS.has(normalized.toLowerCase())) return false;
  if (normalized.toLowerCase().includes("your_") ||
      normalized.toLowerCase().includes("replace-with")) return false;
  if (kind === "accountId" && !/^[a-f0-9]{32}$/i.test(normalized)) return false;
  return true;
}

/**
 * Read-only Cloudflare Workers AI setup inventory.
 * Secret/token values are never returned or logged.
 * Run from the backend directory:
 * node src/modules/ai/provider-setups/cloudflare-workers-ai/scanCloudflareWorkersAiSetup.js
 */
export async function scanCloudflareWorkersAiSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const envExists = await exists(envPath);
  const env = envExists ? parse(await readFile(envPath, "utf8")) : {};

  const sourceFiles = await Promise.all(
    SOURCE_FILES.map(async (file) => ({
      file,
      detected: await exists(path.join(backendRoot, file)),
    })),
  );

  const accountIdPresent = isConfiguredValue(env.CLOUDFLARE_ACCOUNT_ID, "accountId");
  const tokenPresent = isConfiguredValue(env.CLOUDFLARE_API_TOKEN, "token");
  const model = String(env.CLOUDFLARE_AI_MODEL || "").trim();

  return {
    setupNumber: 4,
    setupName: "Setup 4 - Cloudflare Workers AI",
    provider: "Cloudflare Workers AI",
    scanMode: "read-only",
    api: {
      baseUrlTemplate: "https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1",
      chatPath: "/chat/completions",
      authentication: "Bearer API token",
      requiredPermission: "Account Workers AI Read",
      compatibility: "openai-compatible",
    },
    environment: {
      envFileFound: envExists,
      accountId: accountIdPresent ? "present" : "missing_or_placeholder",
      apiToken: tokenPresent ? "present" : "missing_or_placeholder",
      model: model || "not_set",
    },
    integration: {
      transport: "generic OpenAI-compatible provider transport",
      sourceFiles,
      sourceDetected: sourceFiles.some((item) => item.detected),
    },
    status: {
      codeDetected: sourceFiles.some((item) => item.detected),
      environmentValuesPresent: accountIdPresent && tokenPresent,
      databaseProviderConfiguration: "not_inspected",
      connectionTested: false,
      chatTested: false,
    },
    pricing: {
      freeAllocation: "10000_neurons_per_day",
      resetTime: "00:00_UTC",
      unlimitedFreeUsage: false,
      modelEligibilityMustBeVerified: true,
      paidFallbackConfigured: false,
    },
    safety: {
      secretValuesIncludedInReport: false,
      changedConfiguration: false,
      madeNetworkRequests: false,
      enabledProvider: false,
      paidBillingEnabled: false,
    },
    scannedAt: new Date().toISOString(),
  };
}

const invokedPath = process.argv[1]
  ? pathToFileURL(path.resolve(process.argv[1])).href
  : null;

if (invokedPath === import.meta.url) {
  try {
    const report = await scanCloudflareWorkersAiSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`Cloudflare Workers AI setup scan failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
