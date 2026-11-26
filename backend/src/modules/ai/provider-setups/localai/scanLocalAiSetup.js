import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";

const SOURCE_FILES = [
  "utils/providerUrlSecurity.js",
  "utils/configuredProviderRequest.js",
  "utils/testAiProvider.js",
];

const DEFAULT_BASE_URL = "http://127.0.0.1:8080/v1";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function normalizeLoopbackBaseUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return DEFAULT_BASE_URL;

  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    const isLoopback = ["localhost", "127.0.0.1", "::1"].includes(host);

    if (
      !isLoopback ||
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return "invalid_or_not_loopback";
    }

    return url.toString().replace(/\/+$/, "");
  } catch {
    return "invalid_or_not_loopback";
  }
}

function isConfiguredSecret(value) {
  const normalized = String(value || "").trim();
  return Boolean(
    normalized &&
    !["your_api_key", "your_token", "replace-me", "changeme"].includes(normalized.toLowerCase()) &&
    !normalized.toLowerCase().includes("your_") &&
    !normalized.toLowerCase().includes("replace-with"),
  );
}

/**
 * Read-only LocalAI setup inventory.
 * Does not contact the local server, install software, or download models.
 * Run from backend:
 * node src/modules/ai/provider-setups/localai/scanLocalAiSetup.js
 */
export async function scanLocalAiSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const envExists = await exists(envPath);
  const env = envExists ? parse(await readFile(envPath, "utf8")) : {};

  const sourceFiles = await Promise.all(
    SOURCE_FILES.map(async (file) => ({
      file,
      detected: await exists(path.join(backendRoot, file)),
    })),
  );

  const baseUrl = normalizeLoopbackBaseUrl(env.LOCALAI_BASE_URL);
  const model = String(env.LOCALAI_MODEL || "").trim();
  const tokenPresent = isConfiguredSecret(env.LOCALAI_API_KEY);

  return {
    setupNumber: 11,
    setupName: "Setup 11 - LocalAI (Self-hosted AI Runtime)",
    provider: "LocalAI",
    scanMode: "read-only",
    api: {
      baseUrl,
      defaultBaseUrl: DEFAULT_BASE_URL,
      chatPath: "/chat/completions",
      modelsPath: "/models",
      providerType: "local",
      compatibility: "openai-compatible",
      authentication: "not_sent_by_current_generic_local_transport",
    },
    environment: {
      envFileFound: envExists,
      baseUrlStatus: baseUrl === "invalid_or_not_loopback"
        ? "invalid_or_not_loopback"
        : "loopback_url_or_default",
      model: model || "not_set",
      apiKey: tokenPresent ? "present_but_not_used_by_generic_local_transport" : "missing_or_placeholder",
    },
    integration: {
      sourceFiles,
      sourceDetected: sourceFiles.every((item) => item.detected),
      loopbackOnlyEnforcedByProviderUrlSecurity: sourceFiles[0]?.detected === true,
      genericLocalTransportOmitsBearerToken: sourceFiles[1]?.detected === true,
    },
    status: {
      codeDetected: sourceFiles.every((item) => item.detected),
      applicationInstalled: false,
      serverRunning: false,
      installedModelDetected: false,
      databaseProviderConfiguration: "not_inspected",
      connectionTested: false,
      chatTested: false,
    },
    pricing: {
      softwareLicense: "MIT_open_source",
      localInferenceHostedApiFee: "none",
      hardwareDiskAndElectricityRequired: true,
      modelLicense: "varies_by_model",
      commercialUseMustCheckModelLicense: true,
    },
    hardware: {
      suitabilityFor4GBRamPc: "very_limited_check_hardware_fit_before_install",
      cpuOnlySupported: true,
      largeModelsRecommended: false,
      modelDownloadPerformed: false,
    },
    safety: {
      apiKeyValueIncludedInReport: false,
      changedConfiguration: false,
      madeNetworkRequests: false,
      installedSoftware: false,
      downloadedModel: false,
      startedServer: false,
      enabledProvider: false,
      serverMustBeLoopbackOnly: true,
      currentTransportSendsLocalApiKey: false,
    },
    scannedAt: new Date().toISOString(),
  };
}

const invokedPath = process.argv[1]
  ? pathToFileURL(path.resolve(process.argv[1])).href
  : null;

if (invokedPath === import.meta.url) {
  try {
    const report = await scanLocalAiSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`LocalAI setup scan failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
