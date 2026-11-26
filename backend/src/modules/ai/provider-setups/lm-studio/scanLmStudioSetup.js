import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";

const SOURCE_FILES = [
  "utils/providerUrlSecurity.js",
  "utils/configuredProviderRequest.js",
  "utils/testAiProvider.js",
];

const DEFAULT_BASE_URL = "http://127.0.0.1:1234/v1";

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

/**
 * Read-only LM Studio setup inventory.
 * Does not contact the local server, install software, or download models.
 * Run from backend:
 * node src/modules/ai/provider-setups/lm-studio/scanLmStudioSetup.js
 */
export async function scanLmStudioSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const envExists = await exists(envPath);
  const env = envExists ? parse(await readFile(envPath, "utf8")) : {};

  const sourceFiles = await Promise.all(
    SOURCE_FILES.map(async (file) => ({
      file,
      detected: await exists(path.join(backendRoot, file)),
    })),
  );

  const baseUrl = normalizeLoopbackBaseUrl(env.LM_STUDIO_BASE_URL);
  const model = String(env.LM_STUDIO_MODEL || "").trim();

  return {
    setupNumber: 10,
    setupName: "Setup 10 - LM Studio (Local AI)",
    provider: "LM Studio",
    scanMode: "read-only",
    api: {
      baseUrl,
      defaultBaseUrl: DEFAULT_BASE_URL,
      chatPath: "/chat/completions",
      modelsPath: "/models",
      providerType: "local",
      authentication: "none_by_default",
      compatibility: "openai-compatible",
    },
    environment: {
      envFileFound: envExists,
      baseUrlStatus: baseUrl === "invalid_or_not_loopback"
        ? "invalid_or_not_loopback"
        : "loopback_url_or_default",
      model: model || "not_set",
      modelInstalled: "not_checked",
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
      application: "free_local_software",
      inference: "uses_local_hardware_and_electricity",
      hostedApiFee: "none_for_local_inference",
      modelLicense: "varies_by_model",
      unlimitedCompute: false,
    },
    hardware: {
      suitabilityFor4GBRamPc: "very_limited_check_model_requirements_first",
      largeModelsRecommended: false,
      modelDownloadPerformed: false,
    },
    safety: {
      apiKeyRequiredByDefault: false,
      secretValuesIncludedInReport: false,
      changedConfiguration: false,
      madeNetworkRequests: false,
      installedSoftware: false,
      downloadedModel: false,
      startedServer: false,
      enabledProvider: false,
      serverAuthenticationTokenSupportedByCurrentGenericLocalTransport: false,
    },
    scannedAt: new Date().toISOString(),
  };
}

const invokedPath = process.argv[1]
  ? pathToFileURL(path.resolve(process.argv[1])).href
  : null;

if (invokedPath === import.meta.url) {
  try {
    const report = await scanLmStudioSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`LM Studio setup scan failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
