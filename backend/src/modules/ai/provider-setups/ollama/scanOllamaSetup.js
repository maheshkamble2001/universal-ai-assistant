import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";

const SOURCE_FILES = [
  "utils/providerUrlSecurity.js",
  "utils/configuredProviderRequest.js",
  "utils/testAiProvider.js",
];

const DEFAULT_BASE_URL = "http://127.0.0.1:11434/v1";
const RECOMMENDED_SMALL_MODEL = "llama3.2:1b";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function normalizeLocalBaseUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;

  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    const loopback = ["localhost", "127.0.0.1", "::1"].includes(host);

    if (!loopback || !["http:", "https:"].includes(url.protocol) ||
        url.username || url.password || url.search || url.hash) {
      return "invalid_or_not_loopback";
    }

    return url.toString().replace(/\/+$/, "");
  } catch {
    return "invalid_or_not_loopback";
  }
}

/**
 * Read-only Ollama setup inventory. No model list or local server is queried.
 * Run from the backend directory:
 * node src/modules/ai/provider-setups/ollama/scanOllamaSetup.js
 */
export async function scanOllamaSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const envExists = await exists(envPath);
  const env = envExists ? parse(await readFile(envPath, "utf8")) : {};

  const sourceFiles = await Promise.all(
    SOURCE_FILES.map(async (file) => ({
      file,
      detected: await exists(path.join(backendRoot, file)),
    })),
  );

  const baseUrl = normalizeLocalBaseUrl(env.OLLAMA_BASE_URL || DEFAULT_BASE_URL);
  const model = String(env.OLLAMA_MODEL || "").trim();

  return {
    setupNumber: 8,
    setupName: "Setup 8 - Ollama (Local AI)",
    provider: "Ollama",
    scanMode: "read-only",
    api: {
      baseUrl: baseUrl || DEFAULT_BASE_URL,
      chatPath: "/chat/completions",
      modelsPath: "/models",
      authentication: "none_for_local_server",
      providerType: "local",
      compatibility: "openai-compatible",
    },
    environment: {
      envFileFound: envExists,
      baseUrlStatus: baseUrl === "invalid_or_not_loopback"
        ? "invalid_or_not_loopback"
        : "loopback_url_or_default",
      model: model || "not_set",
      recommendedSmallModel: RECOMMENDED_SMALL_MODEL,
      modelInstalled: "not_checked",
    },
    integration: {
      sourceFiles,
      sourceDetected: sourceFiles.every((item) => item.detected),
      loopbackOnlyEnforcedByProviderUrlSecurity: sourceFiles[0]?.detected === true,
    },
    status: {
      codeDetected: sourceFiles.every((item) => item.detected),
      localServerRunning: false,
      installedModelDetected: false,
      databaseProviderConfiguration: "not_inspected",
      connectionTested: false,
      chatTested: false,
    },
    pricing: {
      software: "free_local_software",
      modelDownload: "uses_local_disk",
      inference: "uses_local_hardware_and_electricity",
      hostedApiFee: "none_for_local_inference",
      unlimitedCompute: false,
    },
    hardware: {
      suitabilityFor4GBRamPc: "very_limited_small_models_only_may_still_be_slow",
      recommendedFirstExperiment: RECOMMENDED_SMALL_MODEL,
      largeModelsSuitable: false,
      modelDownloadPerformed: false,
    },
    safety: {
      apiKeyRequired: false,
      secretValuesIncludedInReport: false,
      changedConfiguration: false,
      madeNetworkRequests: false,
      installedSoftware: false,
      downloadedModel: false,
      startedServer: false,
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
    const report = await scanOllamaSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`Ollama setup scan failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
