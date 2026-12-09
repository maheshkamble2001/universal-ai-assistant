/**
 * Collects safe metadata already available in installed provider setup registries.
 * This is local-catalog collection, not proof that the external documentation is current.
 */
export function createProviderRegistryIntelligenceSource({ registry } = {}) {
  if (!registry || typeof registry.listProviders !== "function" || typeof registry.listModels !== "function") {
    throw new TypeError("A provider registry with listProviders() and listModels() is required.");
  }

  return Object.freeze({
    id: "installed-provider-catalog",
    async collect({ providerId = null } = {}) {
      const providers = registry.listProviders().filter((provider) => !providerId || provider.id === providerId);
      const models = registry.listModels({ providerId: providerId || undefined });
      const records = [];

      for (const provider of providers) {
        const sourceUrl = provider.documentationUrl;
        if (!sourceUrl) continue;
        records.push({
          providerId: provider.id,
          key: "provider.metadata",
          value: {
            name: provider.name,
            category: provider.category,
            websiteUrl: provider.websiteUrl,
            documentationUrl: provider.documentationUrl,
            configured: provider.configured,
            status: provider.status,
          },
          sourceUrl,
        });
      }

      for (const model of models) {
        const provider = providers.find((item) => item.id === model.providerId);
        if (!provider?.documentationUrl) continue;
        records.push({
          providerId: model.providerId,
          key: `model.${model.key}`,
          value: {
            key: model.key,
            name: model.name,
            modelId: model.modelId,
            capability: model.capability,
            modality: model.modality,
            tier: model.tier,
            status: model.status,
            configured: model.configured,
          },
          sourceUrl: provider.documentationUrl,
        });
      }
      return records;
    },
  });
}
