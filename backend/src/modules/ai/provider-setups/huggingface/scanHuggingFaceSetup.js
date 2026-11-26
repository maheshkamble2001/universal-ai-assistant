import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";

const SOURCE_FILES = [
  "utils/configuredProviderRequest.js",
  "utils/testAiProvider.js",
];

const DOCUMENTED_EXAMPLE_MODEL = "deepseek-ai/DeepSeek-V4.1-Flash";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function isConfiguredToken(value) {
  const normalized = String(value || "").trim();
  return Boolean(
    normalized &&
    !["your_hf_token", "your_token", "replace-me", "changeme"].includes(normalized.toLowerCase()) &&
    !normalized.toLowerCase().includes("your_") &&
    !normalized.toLowerCase().includes("replace-with"),
  );
}

/**
 * Read-only Hugging Face Inference Providers inventory.
 * Does not call Hugging Face or perform billing/configuration actions.
 * Run from backend:
 * node src/modules/ai/provider-setups/huggingface/scanHuggingFaceSetup.js
 */
export async function scanHuggingFaceSetup({ backendRoot = process.cwd() } = {}) {
  const envPath = path.join(backendRoot, ".env");
  const envExists = await exists(envPath);
  const env = envExists ? parse(await readFile(envPath, "utf8")) : {};

  const sourceFiles = await Promise.all(
    SOURCE_FILES.map(async (file) => ({
      file,
      detected: await exists(path.join(backendRoot, file)),
    })),
  );

  const tokenPresent = isConfiguredToken(env.HF_TOKEN);
  const model = String(env.HF_MODEL || "").trim();

  return {
    setupNumber: 9,
    setupName: "Setup 9 - Hugging Face Inference Providers",
    provider: "Hugging Face",
    scanMode: "read-only",
    api: {
      baseUrl: "https://router.huggingface.co/v1",
      chatPath: "/chat/completions",
      modelsPath: "/models",
      authentication: "Bearer fine-grained HF token",
      requiredTokenPermission: "Make calls to Inference Providers",
      providerType: "external",
      compatibility: "openai-compatible-chat",
    },
    environment: {
      envFileFound: envExists,
      token: tokenPresent ? "present" : "missing_or_placeholder",
      model: model || "not_set",
      modelDocumentationExample: DOCUMENTED_EXAMPLE_MODEL,
      modelIsExampleOnly: true,
    },
    integration: {
      sourceFiles,
      sourceDetected: sourceFiles.some((item) => item.detected),
    },
    status: {
      codeDetected: sourceFiles.some((item) => item.detected),
      environmentTokenPresent: tokenPresent,
      databaseProviderConfiguration: "not_inspected",
      connectionTested: false,
      chatTested: false,
      billingStatusChecked: false,
    },
    pricing: {
      freeAccountIncludedMonthlyCreditsUsd: 0.10,
      freeAccountCreditsSubjectToChange: true,
      freeAccountRequiresPurchasedCreditsAfterCreditsExhausted: true,
      proMonthlyCreditsUsd: 2,
      proIsPaidSubscription: true,
      classificationForFreeAccount: "FREE_LIMITED_MONTHLY_CREDITS",
      openWeightsDoNotImplyFreeHostedInference: true,
      payAsYouGoEnabled: false,
    },
    safety: {
      tokenValueIncludedInReport: false,
      changedConfiguration: false,
      madeNetworkRequests: false,
      purchasedCredits: false,
      enabledPayAsYouGo: false,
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
    const report = await scanHuggingFaceSetup();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`Hugging Face setup scan failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
