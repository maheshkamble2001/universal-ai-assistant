const TEXT_CAPABILITIES = new Set(["chat-completion", "chat", "reasoning", "generation", "coding", "code-generation", "analysis"]);
const UNAVAILABLE_STATUSES = new Set(["RESTRICTED_FOR_NEW_PROJECTS", "VERIFY_API_ID", "NOT_AVAILABLE_IN_GEMINI_DEVELOPER_API"]);

function plain(row) {
  return row?.toJSON ? row.toJSON() : row || {};
}

/**
 * Bridges Prisma-owned managed provider/model records to executable runtime
 * adapters. A database row is eligible only when the provider and exact model
 * key exist in the runtime registry and the managed record is enabled/tested.
 */
export function createManagedRuntimeModelMapping({ models, runtimeRegistry } = {}) {
  if (!models?.AIProvider || !models?.AIModel || typeof runtimeRegistry?.listProviders !== "function" || typeof runtimeRegistry?.listModels !== "function") {
    throw new TypeError("Managed models and a runtime provider registry are required.");
  }

  async function inspect() {
    const [providerRows, modelRows] = await Promise.all([
      models.AIProvider.findAll({ order: [["name", "ASC"]] }),
      models.AIModel.findAll({ order: [["id", "ASC"]] }),
    ]);
    const runtimeProviders = runtimeRegistry.listProviders();
    const runtimeModels = runtimeRegistry.listModels();
    const providerIds = new Set(runtimeProviders.map((item) => String(item.id).trim().toLowerCase()));
    const runtimeByKey = new Map(runtimeModels.map((item) => [
      `${String(item.providerId).trim().toLowerCase()}:${String(item.key).trim()}`,
      item,
    ]));
    const providers = providerRows.map((item) => plain(item));
    const providerById = new Map(providers.map((item) => [Number(item.id), item]));
    const managedProviderBySlug = new Map(providers.map((provider) => [
      String(provider.slug || "").trim().toLowerCase(),
      provider,
    ]));
    const runtimeAdapters = runtimeProviders.map((runtimeProvider) => {
      const id = String(runtimeProvider.id || "").trim().toLowerCase();
      const adapterModels = runtimeModels.filter((model) => String(model.providerId || "").trim().toLowerCase() === id);
      const managedProvider = managedProviderBySlug.get(id) || null;
      return Object.freeze({
        id,
        name: runtimeProvider.name || id,
        category: runtimeProvider.category || "unknown",
        configured: runtimeProvider.configured === true,
        managed: Boolean(managedProvider),
        managedProviderId: managedProvider?.id ?? null,
        modelCount: adapterModels.length,
        capabilities: Object.freeze([...new Set(adapterModels.map((model) => String(model.capability || "").trim().toLowerCase()).filter(Boolean))].sort()),
      });
    }).sort((a, b) => a.name.localeCompare(b.name));
    const mappings = modelRows.map((item) => {
      const model = plain(item);
      const provider = providerById.get(Number(model.provider_id));
      const providerSlug = String(provider?.slug || "").trim().toLowerCase();
      const runtimeModel = runtimeByKey.get(`${providerSlug}:${String(model.model_key || "").trim()}`) || null;
      const providerEnabled = Number(provider?.is_enabled) === 1;
      const modelEnabled = Number(model.is_enabled) === 1;
      const tested = String(model.last_test_status || "").toLowerCase() === "passed";
      let managedRuntimeMetadata = {};
      try { managedRuntimeMetadata = JSON.parse(model.configuration_json || "{}")?.runtime || {}; } catch { managedRuntimeMetadata = {}; }
      const managedCapability = String(managedRuntimeMetadata.capability || "").trim().toLowerCase() || null;
      const runtimeCapability = String(runtimeModel?.capability || "").trim().toLowerCase() || null;
      const managedModalities = Array.isArray(managedRuntimeMetadata.modality) ? managedRuntimeMetadata.modality.map((item) => String(item).trim().toLowerCase()) : [];
      const runtimeModalities = Array.isArray(runtimeModel?.modality) ? runtimeModel.modality.map((item) => String(item).trim().toLowerCase()) : [];
      const capabilityCompatible = (!managedCapability || !runtimeCapability || managedCapability === runtimeCapability)
        && (!managedModalities.length || !runtimeModalities.length || managedModalities.some((item) => runtimeModalities.includes(item)));
      let status = "MAPPED_NOT_ELIGIBLE";
      let reason = "Model is mapped but is not enabled and successfully tested.";
      if (!provider) {
        status = "MANAGED_PROVIDER_MISSING";
        reason = "The model references a provider record that is unavailable.";
      } else if (!providerIds.has(providerSlug)) {
        status = "RUNTIME_ADAPTER_MISSING";
        reason = "No runtime adapter is registered for this provider.";
      } else if (!runtimeModel) {
        status = "RUNTIME_MODEL_MISSING";
        reason = "The exact managed model key is not present in the runtime adapter catalogue.";
      } else if (!capabilityCompatible) {
        status = "CAPABILITY_MISMATCH";
        reason = "Managed model capability or modality does not match the installed runtime catalogue. Run a connection test after correcting the mapping.";
      } else if (UNAVAILABLE_STATUSES.has(runtimeModel.status)) {
        status = "RUNTIME_MODEL_UNAVAILABLE";
        reason = "The runtime catalogue marks this model as unavailable.";
      } else if (!TEXT_CAPABILITIES.has(String(runtimeModel.capability || "").trim().toLowerCase())) {
        status = "UNSUPPORTED_CAPABILITY";
        reason = "The runtime adapter does not support text execution for this model capability.";
      } else if (!providerEnabled) {
        status = "PROVIDER_DISABLED";
        reason = "Enable the provider after enabling and testing at least one model.";
      } else if (!modelEnabled) {
        status = "MODEL_DISABLED";
        reason = "The managed model is disabled.";
      } else if (!tested) {
        status = "MODEL_NOT_TESTED";
        reason = "Run a successful connection test before using this model.";
      } else {
        status = "ELIGIBLE";
        reason = null;
      }
      return Object.freeze({
        providerId: providerSlug || null,
        providerName: provider?.name || null,
        modelId: model.id,
        modelKey: String(model.model_key || ""),
        displayName: model.display_name || null,
        capability: runtimeModel?.capability || null,
        managedCapability,
        capabilityCompatible,
        managedModalities,
        runtimeModalities,
        runtimeModelId: runtimeModel?.modelId || null,
        providerEnabled,
        modelEnabled,
        lastTestStatus: model.last_test_status || "unknown",
        eligible: status === "ELIGIBLE",
        status,
        reason,
      });
    });
    const totals = mappings.reduce((acc, item) => {
      acc.total += 1;
      acc[item.status] = (acc[item.status] || 0) + 1;
      if (item.eligible) acc.eligible += 1;
      return acc;
    }, { total: 0, eligible: 0 });
    return Object.freeze({
      providers: providers.map((provider) => ({
        id: provider.id,
        slug: String(provider.slug || "").toLowerCase(),
        name: provider.name,
        enabled: Number(provider.is_enabled) === 1,
        runtimeAdapterRegistered: providerIds.has(String(provider.slug || "").toLowerCase()),
      })),
      runtimeAdapters: Object.freeze(runtimeAdapters),
      totals: Object.freeze({
        ...totals,
        runtimeAdapters: runtimeAdapters.length,
        adaptersWithoutManagedProvider: runtimeAdapters.filter((adapter) => !adapter.managed).length,
      }),
      mappings: Object.freeze(mappings),
    });
  }

  return Object.freeze({
    async getSummary() {
      return inspect();
    },
    async resolveEligibleModels() {
      const summary = await inspect();
      return summary.mappings.filter((item) => item.eligible).map((item) => ({
        providerId: item.providerId,
        modelKey: item.modelKey,
      }));
    },
  });
}
