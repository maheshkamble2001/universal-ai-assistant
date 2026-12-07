import { readFile } from "node:fs/promises";
import path from "node:path";

import { scanGroqSetup } from "../groq/scanGroqSetup.js";
import { scanOpenRouterSetup } from "../openrouter/scanOpenRouterSetup.js";
import { scanCloudflareWorkersAiSetup } from "../cloudflare-workers-ai/scanCloudflareWorkersAiSetup.js";
import { scanNvidiaNimSetup } from "../nvidia-nim/scanNvidiaNimSetup.js";
import { scanZaiSetup } from "../zai/scanZaiSetup.js";
import { scanCohereSetup } from "../cohere/scanCohereSetup.js";

/**
 * External-provider inventory. Existing provider scanners remain the source
 * of truth for code and environment detection; this registry only normalizes
 * their read-only reports into a stable external setup contract.
 */
export const EXTERNAL_PROVIDER_SCANNERS = Object.freeze([
  { id: "groq", name: "Groq", sdkPackage: "groq-sdk", scanner: scanGroqSetup },
  { id: "openrouter", name: "OpenRouter", sdkPackage: "openai", scanner: scanOpenRouterSetup },
  { id: "cloudflare-workers-ai", name: "Cloudflare Workers AI", sdkPackage: "openai", scanner: scanCloudflareWorkersAiSetup },
  { id: "nvidia-nim", name: "NVIDIA NIM", sdkPackage: "openai", scanner: scanNvidiaNimSetup },
  { id: "zai", name: "Z.ai (GLM)", sdkPackage: "openai", scanner: scanZaiSetup },
  { id: "cohere", name: "Cohere", sdkPackage: "openai", scanner: scanCohereSetup },
]);

async function readInstalledPackages(backendRoot) {
  try {
    const packageJson = JSON.parse(
      await readFile(path.join(backendRoot, "package.json"), "utf8"),
    );
    return {
      ...(packageJson.dependencies || {}),
      ...(packageJson.devDependencies || {}),
    };
  } catch {
    return {};
  }
}

function isConfigured(report) {
  const status = report?.status || {};
  return status.configured === true ||
    status.environmentKeyPresent === true ||
    status.environmentValuesPresent === true ||
    status.environmentTokenPresent === true ||
    report?.environment?.apiKey === "present" ||
    report?.environment?.apiToken === "present" ||
    report?.environment?.token === "present";
}

function safeEnvironmentSummary(environment = {}) {
  const summary = {};
  for (const [name, value] of Object.entries(environment)) {
    if (/key|token|secret|password|credential|authorization/i.test(name)) {
      summary[name] = value === "present" ? "present" : "not_present";
    } else if (typeof value === "string" && value.length <= 128) {
      summary[name] = value;
    } else if (typeof value === "boolean") {
      summary[name] = value;
    }
  }
  return summary;
}

export async function scanExternalProviders({ backendRoot = process.cwd() } = {}) {
  const packages = await readInstalledPackages(backendRoot);
  const providers = await Promise.all(EXTERNAL_PROVIDER_SCANNERS.map(async (entry) => {
    try {
      const report = await entry.scanner({ backendRoot });
      const codeDetected = report?.status?.codeDetected === true ||
        report?.integration?.sourceDetected === true;
      const configured = isConfigured(report);
      return {
        id: entry.id,
        provider: entry.name,
        sdk: {
          package: entry.sdkPackage,
          detected: entry.sdkPackage ? Object.hasOwn(packages, entry.sdkPackage) : null,
        },
        status: {
          codeDetected,
          configured,
          connectionTested: report?.status?.connectionTested === true,
        },
        sourceFiles: (report?.integration?.sourceFiles || []).map(({ file, detected }) => ({
          file,
          detected: detected === true,
        })),
        environment: safeEnvironmentSummary(report?.environment),
        scanStatus: "SCANNED",
        error: null,
      };
    } catch (error) {
      return {
        id: entry.id,
        provider: entry.name,
        sdk: {
          package: entry.sdkPackage,
          detected: entry.sdkPackage ? Object.hasOwn(packages, entry.sdkPackage) : null,
        },
        status: { codeDetected: false, configured: false, connectionTested: false },
        sourceFiles: [],
        environment: {},
        scanStatus: "SCAN_FAILED",
        error: "Provider scanner failed. Check server diagnostics for details.",
      };
    }
  }));

  return {
    scanMode: "read-only",
    summary: {
      total: providers.length,
      scanned: providers.filter((item) => item.scanStatus === "SCANNED").length,
      failed: providers.filter((item) => item.scanStatus === "SCAN_FAILED").length,
      codeDetected: providers.filter((item) => item.status.codeDetected).length,
      configured: providers.filter((item) => item.status.configured).length,
      connectionTested: providers.filter((item) => item.status.connectionTested).length,
    },
    providers,
    scannedAt: new Date().toISOString(),
    safety: {
      madeNetworkRequests: false,
      changedConfiguration: false,
      secretValuesReturned: false,
    },
  };
}

export async function scanExternalProviderById(id, { backendRoot = process.cwd() } = {}) {
  const entry = EXTERNAL_PROVIDER_SCANNERS.find((item) => item.id === id);
  if (!entry) throw new Error("External provider scanner was not found.");

  const packages = await readInstalledPackages(backendRoot);
  const sdk = {
    package: entry.sdkPackage,
    detected: entry.sdkPackage ? Object.hasOwn(packages, entry.sdkPackage) : null,
  };

  try {
    const report = await entry.scanner({ backendRoot });
    return {
      id: entry.id,
      provider: entry.name,
      sdk,
      status: {
        codeDetected: report?.status?.codeDetected === true ||
          report?.integration?.sourceDetected === true,
        configured: isConfigured(report),
        connectionTested: report?.status?.connectionTested === true,
      },
      sourceFiles: (report?.integration?.sourceFiles || []).map(({ file, detected }) => ({
        file,
        detected: detected === true,
      })),
      environment: safeEnvironmentSummary(report?.environment),
      scanStatus: "SCANNED",
      error: null,
    };
  } catch {
    return {
      id: entry.id,
      provider: entry.name,
      sdk,
      status: { codeDetected: false, configured: false, connectionTested: false },
      sourceFiles: [],
      environment: {},
      scanStatus: "SCAN_FAILED",
      error: "Provider scanner failed. Check server diagnostics for details.",
    };
  }
}
