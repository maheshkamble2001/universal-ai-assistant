import { createRequire } from "node:module";
import { PROMPT_PROVIDER_SETUP_REGISTRY } from "./promptProviderSetupRegistry.js";

const require = createRequire(import.meta.url);

function isSdkAvailable(packageName) {
  try {
    require.resolve(packageName);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read-only Gemini Prompt AI setup scan.
 * Does not call Gemini, install packages, modify configuration, or return secrets.
 */
export async function scanPromptProviderSetups({ env = process.env } = {}) {
  const setups = PROMPT_PROVIDER_SETUP_REGISTRY.map((entry) => {
    const sdkInstalled = isSdkAvailable(entry.sdkPackage);
    const apiKeyName = entry.apiKeyEnv.find((name) => String(env[name] ?? "").trim());
    const modelName = entry.modelEnv
      .map((name) => String(env[name] ?? "").trim())
      .find(Boolean) || null;

    return {
      id: entry.id,
      providerId: entry.providerId,
      name: entry.name,
      category: entry.category,
      setupKind: entry.setupKind,
      purpose: [...entry.purpose],
      runtime: entry.runtime,
      sdkPackage: entry.sdkPackage,
      tokenCost: entry.tokenCost,
      officialUrl: entry.officialUrl,
      status: {
        runtimeAvailable: true,
        sdkInstalled,
        apiKeyConfigured: Boolean(apiKeyName),
        configured: sdkInstalled && Boolean(apiKeyName),
        modelConfigured: Boolean(modelName),
        model: modelName,
        connectionTested: false,
        enabled: false,
      },
      credentialSource: apiKeyName ? "environment" : null,
      notes: entry.notes,
    };
  });

  return {
    scanMode: "read-only",
    setups,
    summary: {
      total: setups.length,
      sdkInstalled: setups.filter((item) => item.status.sdkInstalled).length,
      configured: setups.filter((item) => item.status.configured).length,
      missingSdk: setups.filter((item) => !item.status.sdkInstalled).length,
      missingApiKey: setups.filter((item) => !item.status.apiKeyConfigured).length,
    },
    scannedAt: new Date().toISOString(),
    safety: {
      madeNetworkRequests: false,
      testedApiConnection: false,
      changedConfiguration: false,
      secretValuesReturned: false,
    },
  };
}
