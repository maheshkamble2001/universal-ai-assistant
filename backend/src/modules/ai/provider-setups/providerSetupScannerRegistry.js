import { scanGeminiSetup } from "./google-gemini/scanGeminiSetup.js";
import { scanGroqSetup } from "./groq/scanGroqSetup.js";
import { scanOpenRouterSetup } from "./openrouter/scanOpenRouterSetup.js";
import { scanCloudflareWorkersAiSetup } from "./cloudflare-workers-ai/scanCloudflareWorkersAiSetup.js";
import { scanNvidiaNimSetup } from "./nvidia-nim/scanNvidiaNimSetup.js";
import { scanZaiSetup } from "./zai/scanZaiSetup.js";
import { scanCohereSetup } from "./cohere/scanCohereSetup.js";
import { scanOllamaSetup } from "./ollama/scanOllamaSetup.js";
import { scanLmStudioSetup } from "./lm-studio/scanLmStudioSetup.js";
import { scanLocalAiSetup } from "./localai/scanLocalAiSetup.js";

/**
 * Aggregate read-only inventory for every active Provider Setup.
 * Scanners inspect source/config presence only. They do not call provider APIs,
 * install software, start local servers, enable providers, or change settings.
 */
export const PROVIDER_SETUP_SCANNERS = [
  { id: "google-gemini-chat", provider: "Google Gemini", purpose: "Chat Generation", pricingClass: "FREE_TIER", scanner: scanGeminiSetup },
  { id: "google-gemini-embeddings", provider: "Google Gemini", purpose: "Knowledge Embeddings", pricingClass: "FREE_TIER", scanner: scanGeminiSetup },
  { id: "groq", provider: "Groq", purpose: "Hosted Chat API", pricingClass: "FREE_TIER_MODEL_DEPENDENT", scanner: scanGroqSetup },
  { id: "openrouter", provider: "OpenRouter", purpose: "Free routed models", pricingClass: "FREE_MODELS_ONLY", lifecycle: "SKIPPED_BY_ADMIN", scanner: scanOpenRouterSetup },
  { id: "cloudflare-workers-ai", provider: "Cloudflare Workers AI", purpose: "Hosted inference", pricingClass: "FREE_DAILY_ALLOWANCE", lifecycle: "SKIPPED_BY_ADMIN", scanner: scanCloudflareWorkersAiSetup },
  { id: "nvidia-nim", provider: "NVIDIA NIM", purpose: "Developer inference", pricingClass: "FREE_DEVELOPER_ACCESS_LIMITED", scanner: scanNvidiaNimSetup },
  { id: "zai", provider: "Z.ai (GLM)", purpose: "Hosted Chat API", pricingClass: "FREE_MODEL_ALLOWLIST", lifecycle: "SKIPPED_BY_ADMIN", scanner: scanZaiSetup },
  { id: "cohere", provider: "Cohere", purpose: "Trial / Evaluation", pricingClass: "FREE_TRIAL_ONLY", scanner: scanCohereSetup },
  { id: "ollama", provider: "Ollama", purpose: "Local inference", pricingClass: "FREE_LOCAL_SOFTWARE", lifecycle: "DEFERRED_SYSTEM_AI_TESTING", scanner: scanOllamaSetup },
  { id: "lm-studio", provider: "LM Studio", purpose: "Local inference", pricingClass: "FREE_LOCAL_SOFTWARE", lifecycle: "DEFERRED_SYSTEM_AI_TESTING", scanner: scanLmStudioSetup },
  { id: "localai", provider: "LocalAI", purpose: "Self-hosted inference", pricingClass: "FREE_LOCAL_SOFTWARE", lifecycle: "DEFERRED_SYSTEM_AI_TESTING", scanner: scanLocalAiSetup },
];

function summarizeSetup(setup, report, scanError = null) {
  const sourceFiles = report?.integration?.sourceFiles || [];
  const codeDetected = report?.status?.codeDetected === true;
  const configured =
    report?.status?.configured === true ||
    report?.status?.environmentKeyPresent === true ||
    report?.status?.environmentValuesPresent === true ||
    report?.status?.environmentTokenPresent === true ||
    report?.environment?.apiKey === "present" ||
    report?.environment?.apiKey === "present_but_not_used_by_generic_local_transport" ||
    report?.environment?.token === "present";

  return {
    id: setup.id,
    provider: setup.provider,
    purpose: setup.purpose,
    pricingClass: setup.pricingClass,
    scanStatus: scanError ? "SCAN_FAILED" : codeDetected ? "SCANNED_CODE_DETECTED" : "SCANNED_CODE_NOT_DETECTED",
    codeDetected,
    configured,
    connectionTested: report?.status?.connectionTested === true,
    chatTested: report?.status?.chatTested === true,
    sourceFiles,
    report: report || null,
    error: scanError,
  };
}

export async function scanAllProviderSetups({ backendRoot = process.cwd() } = {}) {
  const results = await Promise.all(PROVIDER_SETUP_SCANNERS.map(async (setup) => {
    if (setup.lifecycle === "SKIPPED_BY_ADMIN" || setup.lifecycle === "DEFERRED_SYSTEM_AI_TESTING") {
      return {
        id: setup.id,
        provider: setup.provider,
        purpose: setup.purpose,
        pricingClass: setup.pricingClass,
        scanStatus: setup.lifecycle,
        lifecycle: setup.lifecycle,
        codeDetected: false,
        configured: false,
        connectionTested: false,
        chatTested: false,
        sourceFiles: [],
        report: null,
        error: null,
      };
    }
    try {
      const report = await setup.scanner({ backendRoot });
      return summarizeSetup(setup, report);
    } catch (error) {
      return summarizeSetup(setup, null, error?.message || "Scanner failed");
    }
  }));

  const summary = {
    total: results.length,
    scanned: results.filter((item) => !["SCAN_FAILED", "SKIPPED_BY_ADMIN", "DEFERRED_SYSTEM_AI_TESTING"].includes(item.scanStatus)).length,
    failed: results.filter((item) => item.scanStatus === "SCAN_FAILED").length,
    skipped: results.filter((item) => item.scanStatus === "SKIPPED_BY_ADMIN").length,
    deferred: results.filter((item) => item.scanStatus === "DEFERRED_SYSTEM_AI_TESTING").length,
    codeDetected: results.filter((item) => item.codeDetected).length,
    configured: results.filter((item) => item.configured).length,
    connectionTested: results.filter((item) => item.connectionTested).length,
    chatTested: results.filter((item) => item.chatTested).length,
  };

  return {
    scanMode: "read-only",
    summary,
    setups: results,
    scannedAt: new Date().toISOString(),
    safety: {
      madeNetworkRequests: false,
      changedConfiguration: false,
      enabledProviders: false,
      secretValuesReturned: false,
    },
  };
}


const INDIVIDUAL_HOSTED_SETUP_IDS = new Set(["groq", "nvidia-nim", "cohere"]);

export async function scanProviderSetupById(id, { backendRoot = process.cwd() } = {}) {
  if (!INDIVIDUAL_HOSTED_SETUP_IDS.has(id)) {
    throw new Error("Individual setup scan is not enabled for this provider.");
  }
  const setup = PROVIDER_SETUP_SCANNERS.find((item) => item.id === id);
  if (!setup) throw new Error("Provider setup was not found.");
  return setup.scanner({ backendRoot });
}
