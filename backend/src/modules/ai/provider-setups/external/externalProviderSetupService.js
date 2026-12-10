import {
  EXTERNAL_PROVIDER_SCANNERS,
  scanExternalProviderById,
  scanExternalProviders,
} from "./externalProviderRegistry.js";
import {
  PROVIDER_SETUP_LIVE_TEST_IDS,
  testProviderSetupConnection,
} from "../providerSetupLiveTest.js";

/**
 * Application service for external provider setup discovery.
 * Connectivity is intentionally represented independently from local setup
 * detection; only an explicit live-test workflow may mark it as tested.
 */
export function getExternalProviderCatalog() {
  return EXTERNAL_PROVIDER_SCANNERS.map(({ id, name, sdkPackage }) => ({
    id,
    provider: name,
    sdkPackage,
    capabilities: {
      codeDetection: true,
      configurationDetection: true,
      liveConnectionTest: PROVIDER_SETUP_LIVE_TEST_IDS.includes(id),
    },
  }));
}

function addLifecycleStatuses(provider) {
  const connectionTested = provider.status?.connectionTested === true;
  return {
    ...provider,
    status: {
      ...provider.status,
      codeDetection: provider.status?.codeDetected ? "DETECTED" : "NOT_DETECTED",
      configuration: provider.status?.configured ? "CONFIGURED" : "NOT_CONFIGURED",
      connection: connectionTested ? "TESTED" : "NOT_TESTED",
    },
  };
}

export async function getExternalProviderSetupInventory(options = {}) {
  const inventory = await scanExternalProviders(options);
  const providers = inventory.providers.map(addLifecycleStatuses);
  return {
    ...inventory,
    providers,
    catalog: getExternalProviderCatalog(),
    summary: {
      ...inventory.summary,
      connectionNotTested: providers.filter(
        (provider) => provider.status.connection === "NOT_TESTED",
      ).length,
    },
  };
}

export async function getExternalProviderSetupById(id, options = {}) {
  const provider = await scanExternalProviderById(id, options);
  return addLifecycleStatuses(provider);
}

/**
 * Explicit live connectivity test. This is deliberately separate from scans
 * and only delegates to the existing allowlisted provider test implementation.
 */
export async function testExternalProviderConnection({ providerId, apiKey, model } = {}) {
  const normalizedId = String(providerId || "").trim().toLowerCase();
  if (!EXTERNAL_PROVIDER_SCANNERS.some((provider) => provider.id === normalizedId)) {
    return {
      success: false,
      status: 404,
      message: "External provider was not found.",
      data: null,
    };
  }
  if (!PROVIDER_SETUP_LIVE_TEST_IDS.includes(normalizedId)) {
    return {
      success: false,
      status: 501,
      message: "Live connection testing is not enabled for this provider yet.",
      data: { runningStatus: "NOT_SUPPORTED", providerId: normalizedId },
    };
  }
  return testProviderSetupConnection({
    providerId: normalizedId,
    apiKey,
    model,
  });
}
