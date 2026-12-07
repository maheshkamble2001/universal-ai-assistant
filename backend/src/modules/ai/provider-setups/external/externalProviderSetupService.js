import {
  EXTERNAL_PROVIDER_SCANNERS,
  scanExternalProviderById,
  scanExternalProviders,
} from "./externalProviderRegistry.js";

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
      liveConnectionTest: false,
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
