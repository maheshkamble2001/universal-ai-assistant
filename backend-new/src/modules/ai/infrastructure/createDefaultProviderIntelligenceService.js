import { createProviderIntelligenceService } from "../application/createProviderIntelligenceService.js";
import { createDefaultAIProviderRegistry } from "./createDefaultAIProviderRegistry.js";
import { createProviderRegistryIntelligenceSource } from "./createProviderRegistryIntelligenceSource.js";

export function createDefaultProviderIntelligenceService(options = {}) {
  const registry = options.registry ?? createDefaultAIProviderRegistry(options);
  const source = createProviderRegistryIntelligenceSource({ registry });
  return createProviderIntelligenceService({
    sources: [source],
    // The installed catalogue is a collection source, not an independent verifier.
    // Until an independent verification adapter is configured, findings remain NEEDS_REVIEW.
    verifier: options.verifier ?? (async () => ({
      verified: false,
      reason: "Collected from the installed provider setup catalogue; independent official-source verification is not configured yet.",
    })),
    currentRecords: options.currentRecords ?? (async () => []),
    clock: options.clock,
  });
}
