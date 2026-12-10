const SECRET_FIELD = /(api.?key|secret|token|password|credential|authorization|private.?key)/i;

function parseConfiguration(value) {
  if (value === undefined) return "{}";
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw Object.assign(new Error("configuration must be a JSON object."), { status: 400, code: "INVALID_MODEL_CONFIGURATION" });
  }
  const serialized = JSON.stringify(value);
  if (serialized.length > 12000) {
    throw Object.assign(new Error("configuration exceeds the 12 KB limit."), { status: 400, code: "MODEL_CONFIGURATION_TOO_LARGE" });
  }
  const inspect = (item) => {
    if (!item || typeof item !== "object") return;
    for (const [key, nested] of Object.entries(item)) {
      if (SECRET_FIELD.test(key)) {
        throw Object.assign(new Error("Credentials cannot be stored in model configuration. Use the encrypted provider credential flow."), { status: 400, code: "MODEL_CONFIGURATION_CONTAINS_SECRET" });
      }
      inspect(nested);
    }
  };
  inspect(value);
  return serialized;
}

function sanitizeConfiguration(value) {
  if (Array.isArray(value)) return value.map(sanitizeConfiguration);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, nested]) => [
    key,
    SECRET_FIELD.test(key) ? "[REDACTED]" : sanitizeConfiguration(nested),
  ]));
}

function serializeProvider(provider) {
  const source = provider?.toJSON ? provider.toJSON() : provider || {};
  return {
    id: source.id, name: source.name, slug: source.slug,
    provider_type: source.provider_type, base_url: source.base_url,
    default_model: source.default_model, is_enabled: source.is_enabled,
    created_at: source.created_at, updated_at: source.updated_at,
  };
}

function serializeModel(model, provider) {
  let configuration = {};
  try { configuration = sanitizeConfiguration(JSON.parse(model.configuration_json || "{}")); } catch { configuration = {}; }
  return {
    id: model.id,
    providerId: model.provider_id,
    providerName: provider?.name || null,
    providerSlug: provider?.slug || null,
    modelKey: model.model_key,
    displayName: model.display_name,
    versionLabel: model.version_label,
    configuration,
    enabled: Number(model.is_enabled) === 1,
    lastTestStatus: model.last_test_status,
    lastTestedAt: model.last_tested_at,
    lastResponseMs: model.last_response_ms,
    createdAt: model.created_at,
    updatedAt: model.updated_at,
  };
}

function validText(value, max, field) {
  const result = String(value ?? "").trim();
  if (!result || result.length > max) {
    throw Object.assign(new Error(field + " is required and must be at most " + max + " characters."), { status: 400, code: "INVALID_" + field.toUpperCase().replace(/[^A-Z0-9]+/g, "_") });
  }
  return result;
}

export function createManagedAIModelsController({ models, auditLogger = null, auditModel = null, getHealthExecutionStatus = null, usageTelemetry = null, runtimeMapping = null, quotaService = null, runtimeRegistry = null } = {}) {
  if (!models?.AIProvider || !models?.AIModel || !models?.AIModelTestLog) {
    throw new TypeError("Managed AI model database models are required.");
  }
  const { AIProvider, AIModel, AIModelTestLog } = models;
  const actorId = (req) => Number(req.user?.id ?? req.auth?.userId ?? req.userId) || null;

  async function findProvider(providerId) {
    const provider = await AIProvider.findByPk(Number(providerId));
    if (!provider) throw Object.assign(new Error("The selected AI provider was not found."), { status: 404, code: "AI_PROVIDER_NOT_FOUND" });
    return provider;
  }

  return Object.freeze({
    async syncRuntimeModels(req, res) {
      if (!runtimeRegistry || typeof runtimeRegistry.listProviders !== "function" || typeof runtimeRegistry.listModels !== "function") {
        throw Object.assign(new Error("Runtime model catalogue is unavailable."), { status: 503, code: "RUNTIME_MODEL_CATALOGUE_UNAVAILABLE" });
      }
      const provider = await findProvider(req.params.providerId);
      const slug = String(provider.slug || "").trim().toLowerCase();
      const runtimeProviders = runtimeRegistry.listProviders();
      if (!runtimeProviders.some((item) => String(item.id || "").trim().toLowerCase() === slug)) {
        throw Object.assign(new Error("No installed runtime adapter matches this managed provider slug."), { status: 409, code: "RUNTIME_ADAPTER_NOT_INSTALLED" });
      }
      const catalogue = runtimeRegistry.listModels({ providerId: slug });
      if (!Array.isArray(catalogue) || catalogue.length === 0) {
        return res.status(200).json({
          success: true,
          message: "The installed adapter has no model catalogue entries to register.",
          data: { providerId: provider.id, providerSlug: slug, discovered: 0, created: 0, skippedExisting: 0 },
        });
      }
      if (catalogue.length > 200) {
        throw Object.assign(new Error("The runtime catalogue exceeds the 200-model registration safety limit."), { status: 409, code: "RUNTIME_MODEL_CATALOGUE_TOO_LARGE" });
      }
      const normalized = catalogue.map((item) => {
        const modelKey = String(item?.key || "").trim();
        const displayName = String(item?.name || modelKey).trim();
        if (!modelKey || modelKey.length > 200 || !displayName || displayName.length > 200) {
          throw Object.assign(new Error("The runtime catalogue contains an invalid model entry."), { status: 502, code: "INVALID_RUNTIME_MODEL_METADATA" });
        }
        const metadata = {
          source: "runtime-adapter",
          providerId: slug,
          runtimeModelId: item.modelId || null,
          capability: item.capability || null,
          modality: Array.isArray(item.modality) ? item.modality.slice(0, 12) : [],
          tier: item.tier || null,
          catalogueStatus: item.status || "CATALOGUED",
          note: typeof item.note === "string" ? item.note.slice(0, 500) : null,
        };
        return { modelKey, displayName, versionLabel: item.tier ? String(item.tier).slice(0, 100) : null, configuration_json: JSON.stringify({ runtime: metadata }) };
      });
      const sequelize = AIProvider.sequelize;
      if (!sequelize || AIModel.sequelize !== sequelize || typeof sequelize.transaction !== "function") {
        throw Object.assign(new Error("Managed provider and model tables must share a transaction-capable database connection."), { status: 503, code: "MODEL_SYNC_TRANSACTION_UNAVAILABLE" });
      }
      const transaction = await sequelize.transaction();
      try {
        const existingRows = await AIModel.findAll({ where: { provider_id: provider.id }, transaction });
        const existingKeys = new Set(existingRows.map((item) => String(item.model_key || "").trim()));
        const created = [];
        let skippedExisting = 0;
        const now = new Date().toISOString();
        for (const item of normalized) {
          if (existingKeys.has(item.modelKey)) {
            skippedExisting += 1;
            continue;
          }
          const record = await AIModel.create({
            provider_id: provider.id,
            model_key: item.modelKey,
            display_name: item.displayName,
            version_label: item.versionLabel,
            configuration_json: item.configuration_json,
            is_enabled: 0,
            last_test_status: "unknown",
            last_tested_at: null,
            last_response_ms: null,
            created_by: actorId(req),
            created_at: now,
            updated_at: now,
          }, { transaction });
          created.push(serializeModel(record, provider));
          existingKeys.add(item.modelKey);
        }
        await transaction.commit();
        return res.status(201).json({
          success: true,
          message: "Runtime models synchronized. New model records remain disabled and untested; existing model settings were preserved.",
          data: {
            providerId: provider.id,
            providerSlug: slug,
            discovered: normalized.length,
            created: created.length,
            skippedExisting,
            models: created,
          },
        });
      } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        throw error;
      }
    },

    async listProviders(_req, res) {
      const providers = await AIProvider.findAll({
        attributes: ["id", "name", "slug", "provider_type", "base_url", "default_model", "is_enabled", "created_at", "updated_at"],
        order: [["name", "ASC"]],
      });
      return res.status(200).json({ success: true, data: providers.map((item) => item.toJSON ? item.toJSON() : item) });
    },

    async createProvider(req, res) {
      const name = validText(req.body?.name, 160, "name");
      const slug = validText(req.body?.slug, 100, "slug").toLowerCase();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw Object.assign(new Error("slug must contain lowercase letters, numbers and hyphens only."), { status: 400, code: "INVALID_PROVIDER_SLUG" });
      const duplicate = await AIProvider.findOne({ where: { slug } });
      if (duplicate) throw Object.assign(new Error("A provider with this slug already exists."), { status: 409, code: "AI_PROVIDER_ALREADY_EXISTS" });
      const baseUrl = req.body?.baseUrl ? String(req.body.baseUrl).trim() : null;
      if (baseUrl) {
        let parsed;
        try { parsed = new URL(baseUrl); } catch { throw Object.assign(new Error("baseUrl must be a valid HTTPS URL."), { status: 400, code: "INVALID_PROVIDER_BASE_URL" }); }
        if (parsed.protocol !== "https:") throw Object.assign(new Error("baseUrl must use HTTPS."), { status: 400, code: "INVALID_PROVIDER_BASE_URL" });
      }
      const now = new Date().toISOString();
      const provider = await AIProvider.create({
        name, slug, provider_type: String(req.body?.providerType || "external").trim().toLowerCase().slice(0, 40),
        base_url: baseUrl, default_model: req.body?.defaultModel ? String(req.body.defaultModel).trim().slice(0, 200) : null,
        is_enabled: 0, created_by: actorId(req), created_at: now, updated_at: now,
      });
      return res.status(201).json({ success: true, data: serializeProvider(provider) });
    },

    async updateProvider(req, res) {
      const provider = await findProvider(req.params.providerId);
      const changes = {};
      if (req.body?.name !== undefined) changes.name = validText(req.body.name, 160, "name");
      if (req.body?.slug !== undefined) {
        const slug = validText(req.body.slug, 100, "slug").toLowerCase();
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw Object.assign(new Error("slug must contain lowercase letters, numbers and hyphens only."), { status: 400, code: "INVALID_PROVIDER_SLUG" });
        const duplicate = await AIProvider.findOne({ where: { slug } });
        if (duplicate && Number(duplicate.id) !== Number(provider.id)) throw Object.assign(new Error("A provider with this slug already exists."), { status: 409, code: "AI_PROVIDER_ALREADY_EXISTS" });
        changes.slug = slug;
      }
      if (req.body?.baseUrl !== undefined) {
        const value = req.body.baseUrl ? String(req.body.baseUrl).trim() : null;
        if (value) {
          let parsed;
          try { parsed = new URL(value); } catch { throw Object.assign(new Error("baseUrl must be a valid HTTPS URL."), { status: 400, code: "INVALID_PROVIDER_BASE_URL" }); }
          if (parsed.protocol !== "https:") throw Object.assign(new Error("baseUrl must use HTTPS."), { status: 400, code: "INVALID_PROVIDER_BASE_URL" });
        }
        changes.base_url = value;
      }
      if (req.body?.defaultModel !== undefined) changes.default_model = req.body.defaultModel ? String(req.body.defaultModel).trim().slice(0, 200) : null;
      if (req.body?.providerType !== undefined) changes.provider_type = String(req.body.providerType).trim().toLowerCase().slice(0, 40);
      changes.updated_at = new Date().toISOString();
      await provider.update(changes);
      return res.status(200).json({ success: true, data: serializeProvider(provider) });
    },

    async setProviderEnabled(req, res) {
      const provider = await findProvider(req.params.providerId);
      if (typeof req.body?.enabled !== "boolean") {
        throw Object.assign(new Error("enabled must be a boolean."), { status: 400, code: "INVALID_ENABLED_VALUE" });
      }
      if (typeof auditLogger !== "function") {
        throw Object.assign(new Error("Provider activation audit storage is unavailable. No activation change was made."), {
          status: 503,
          code: "PROVIDER_ACTIVATION_AUDIT_UNAVAILABLE",
        });
      }
      if (req.body.enabled) {
        const enabledModels = await AIModel.findAll({
          where: { provider_id: provider.id, is_enabled: 1 },
          attributes: ["id", "last_test_status"],
        });
        if (!enabledModels.some((model) => String(model.last_test_status).toLowerCase() === "passed")) {
          throw Object.assign(new Error("Enable and successfully test at least one model before activating this provider."), {
            status: 409,
            code: "AI_PROVIDER_REQUIRES_TESTED_ENABLED_MODEL",
          });
        }
      }
      const previousEnabled = Number(provider.is_enabled) === 1;
      const nextEnabled = req.body.enabled;
      if (previousEnabled === nextEnabled) {
        return res.status(200).json({ success: true, data: serializeProvider(provider), auditRecorded: true, changed: false });
      }
      await provider.update({
        is_enabled: nextEnabled ? 1 : 0,
        updated_at: new Date().toISOString(),
      });
      try {
        await auditLogger({
          actorUserId: actorId(req),
          action: nextEnabled ? "PROVIDER_ACTIVATED" : "PROVIDER_DEACTIVATED",
          entityId: provider.id,
          outcome: "SUCCESS",
          metadata: {
            providerSlug: provider.slug,
            providerName: provider.name,
            previousEnabled,
            enabled: nextEnabled,
          },
        });
      } catch (auditError) {
        try {
          await provider.update({
            is_enabled: previousEnabled ? 1 : 0,
            updated_at: new Date().toISOString(),
          });
        } catch {
          throw Object.assign(new Error("Audit recording failed and provider state rollback also failed. Verify provider activation state before retrying."), {
            status: 503,
            code: "PROVIDER_ACTIVATION_AUDIT_ROLLBACK_FAILED",
          });
        }
        throw Object.assign(new Error("Provider activation audit could not be saved. The activation change was rolled back."), {
          status: 503,
          code: "PROVIDER_ACTIVATION_AUDIT_FAILED",
          cause: auditError,
        });
      }
      return res.status(200).json({ success: true, data: serializeProvider(provider), auditRecorded: true, changed: true });
    },

    async getRuntimeMappingSummary(_req, res) {
      if (!runtimeMapping || typeof runtimeMapping.getSummary !== "function") {
        return res.status(503).json({
          success: false,
          code: "RUNTIME_MODEL_MAPPING_UNAVAILABLE",
          message: "Runtime provider/model mapping diagnostics are temporarily unavailable.",
        });
      }
      const data = await runtimeMapping.getSummary();
      return res.status(200).json({ success: true, data });
    },

    async getQuotaSummary(req, res) {
      if (!quotaService || typeof quotaService.getSummary !== "function") {
        return res.status(503).json({ success: false, code: "PROVIDER_QUOTA_UNAVAILABLE", message: "Provider quota monitoring is temporarily unavailable." });
      }
      const requestedDays = Number.parseInt(req.query?.days, 10);
      const days = Number.isFinite(requestedDays) ? Math.max(1, Math.min(30, requestedDays)) : 7;
      const data = await quotaService.getSummary({ periodDays: days });
      return res.status(200).json({ success: true, data });
    },

    async getUsageSummary(req, res) {
      const days = Math.max(1, Math.min(90, Number.parseInt(req.query?.days, 10) || 30));
      const data = typeof usageTelemetry?.getSummary === "function"
        ? await usageTelemetry.getSummary({ days })
        : { available: false, days, totals: { requests: 0, succeeded: 0, failed: 0, rateLimited: 0, inputTokens: 0, outputTokens: 0, averageLatencyMs: null }, providers: [] };
      return res.status(200).json({ success: true, data });
    },

    async getHealthSummary(_req, res) {
      const execution = typeof getHealthExecutionStatus === "function" ? await getHealthExecutionStatus().catch(() => ({ enabled: false, unavailable: true, nextRunAt: null, activeRun: null, lastRun: null })) : { enabled: false, unavailable: true, nextRunAt: null, activeRun: null, lastRun: null };
      const providers = await AIProvider.findAll({
        where: { is_enabled: 1 },
        attributes: ["id", "name", "slug"],
        order: [["name", "ASC"]],
      });
      if (!providers.length) {
        return res.status(200).json({
          success: true,
          data: { status: "NO_ACTIVE_PROVIDERS", totals: { providers: 0, models: 0, healthy: 0, unhealthy: 0, untested: 0 }, lastCheckedAt: null, execution, providers: [] },
        });
      }
      const providerIds = providers.map((provider) => provider.id);
      const models = await AIModel.findAll({
        where: { provider_id: providerIds, is_enabled: 1 },
        attributes: ["id", "provider_id", "model_key", "display_name", "last_test_status", "last_tested_at", "last_response_ms"],
        order: [["id", "ASC"]],
      });
      const providerMap = new Map(providers.map((provider) => [Number(provider.id), {
        id: provider.id, name: provider.name, slug: provider.slug,
        models: 0, healthy: 0, unhealthy: 0, untested: 0, lastCheckedAt: null, modelDetails: [],
      }]));
      let healthy = 0, unhealthy = 0, untested = 0, lastCheckedAt = null;
      models.forEach((model) => {
        const provider = providerMap.get(Number(model.provider_id));
        if (!provider) return;
        const status = model.last_test_status === "passed" ? "HEALTHY" : model.last_test_status === "failed" ? "UNHEALTHY" : "UNTESTED";
        provider.models += 1;
        if (status === "HEALTHY") { healthy += 1; provider.healthy += 1; }
        else if (status === "UNHEALTHY") { unhealthy += 1; provider.unhealthy += 1; }
        else { untested += 1; provider.untested += 1; }
        const testedAt = model.last_tested_at || null;
        if (testedAt && (!lastCheckedAt || String(testedAt) > String(lastCheckedAt))) lastCheckedAt = testedAt;
        if (testedAt && (!provider.lastCheckedAt || String(testedAt) > String(provider.lastCheckedAt))) provider.lastCheckedAt = testedAt;
        const detail = {
          id: model.id, modelKey: model.model_key, displayName: model.display_name,
          status, lastTestedAt: testedAt, responseMs: model.last_response_ms ?? null,
        };
        provider.modelDetails.push(detail);
      });
      const providerData = [...providerMap.values()].map((provider) => ({
        id: provider.id, name: provider.name, slug: provider.slug,
        models: provider.models, healthy: provider.healthy, unhealthy: provider.unhealthy,
        untested: provider.untested, lastCheckedAt: provider.lastCheckedAt,
        status: provider.models === 0 ? "NO_ENABLED_MODELS" : provider.unhealthy > 0 ? "UNHEALTHY" : provider.untested > 0 ? "PENDING" : "HEALTHY",
        modelDetails: provider.modelDetails,
      }));
      return res.status(200).json({
        success: true,
        data: {
          status: models.length === 0 ? "NO_ENABLED_MODELS" : unhealthy > 0 ? "DEGRADED" : untested > 0 ? "PENDING" : "HEALTHY",
          totals: { providers: providers.length, models: models.length, healthy, unhealthy, untested },
          lastCheckedAt,
          execution,
          providers: providerData,
        },
      });
    },

    async listModels(req, res) {
      const page = Math.max(1, Number.parseInt(req.query?.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 20));
      const where = {};
      if (req.query?.providerId) where.provider_id = Number(req.query.providerId);
      if (req.query?.enabled === "true") where.is_enabled = 1;
      if (req.query?.enabled === "false") where.is_enabled = 0;
      if (req.query?.search) {
        const needle = String(req.query.search).trim().toLowerCase();
        if (needle) {
          const all = await AIModel.findAll({ where, order: [["id", "DESC"]] });
          const filtered = all.filter((item) => [item.model_key, item.display_name, item.version_label].some((v) => String(v || "").toLowerCase().includes(needle)));
          const total = filtered.length;
          const selected = filtered.slice((page - 1) * limit, page * limit);
          const providerIds = [...new Set(selected.map((item) => item.provider_id))];
          const providerRows = await AIProvider.findAll({ where: { id: providerIds } });
          const providerMap = new Map(providerRows.map((item) => [item.id, item]));
          return res.status(200).json({ success: true, data: selected.map((item) => serializeModel(item, providerMap.get(item.provider_id))), meta: { total, page, limit, pages: Math.ceil(total / limit), hasNextPage: page * limit < total, hasPreviousPage: page > 1 } });
        }
      }
      const result = await AIModel.findAndCountAll({ where, order: [["id", "DESC"]], limit, offset: (page - 1) * limit });
      const providerIds = [...new Set(result.rows.map((item) => item.provider_id))];
      const providerRows = providerIds.length ? await AIProvider.findAll({ where: { id: providerIds } }) : [];
      const providerMap = new Map(providerRows.map((item) => [item.id, item]));
      return res.status(200).json({
        success: true,
        data: result.rows.map((item) => serializeModel(item, providerMap.get(item.provider_id))),
        meta: { total: result.count, page, limit, pages: Math.ceil(result.count / limit), hasNextPage: page * limit < result.count, hasPreviousPage: page > 1 },
      });
    },

    async createModel(req, res) {
      const providerId = Number(req.body?.providerId);
      if (!Number.isSafeInteger(providerId) || providerId < 1) throw Object.assign(new Error("A valid providerId is required."), { status: 400, code: "INVALID_PROVIDER_ID" });
      const provider = await findProvider(providerId);
      const modelKey = validText(req.body?.modelKey, 200, "modelKey");
      const displayName = validText(req.body?.displayName, 200, "displayName");
      const duplicate = await AIModel.findOne({ where: { provider_id: providerId, model_key: modelKey } });
      if (duplicate) throw Object.assign(new Error("This model is already registered for the selected provider."), { status: 409, code: "AI_MODEL_ALREADY_EXISTS" });
      const now = new Date().toISOString();
      const created = await AIModel.create({
        provider_id: providerId, model_key: modelKey, display_name: displayName,
        version_label: req.body?.versionLabel ? String(req.body.versionLabel).trim().slice(0, 100) : null,
        configuration_json: parseConfiguration(req.body?.configuration),
        is_enabled: 0, last_test_status: "unknown", created_by: actorId(req),
        created_at: now, updated_at: now,
      });
      return res.status(201).json({ success: true, data: serializeModel(created, provider) });
    },

    async updateModel(req, res) {
      const model = await AIModel.findByPk(Number(req.params.modelId));
      if (!model) return res.status(404).json({ success: false, code: "AI_MODEL_NOT_FOUND", message: "The requested managed model was not found." });
      const changes = {};
      if (req.body?.displayName !== undefined) changes.display_name = validText(req.body.displayName, 200, "displayName");
      if (req.body?.versionLabel !== undefined) changes.version_label = req.body.versionLabel === null ? null : String(req.body.versionLabel).trim().slice(0, 100);
      if (req.body?.configuration !== undefined) changes.configuration_json = parseConfiguration(req.body.configuration);
      if (req.body?.modelKey !== undefined) {
        const key = validText(req.body.modelKey, 200, "modelKey");
        const duplicate = await AIModel.findOne({ where: { provider_id: model.provider_id, model_key: key } });
        if (duplicate && Number(duplicate.id) !== Number(model.id)) throw Object.assign(new Error("This model is already registered for the selected provider."), { status: 409, code: "AI_MODEL_ALREADY_EXISTS" });
        changes.model_key = key;
      }
      changes.updated_at = new Date().toISOString();
      await model.update(changes);
      const provider = await findProvider(model.provider_id);
      return res.status(200).json({ success: true, data: serializeModel(model, provider) });
    },

    async setModelEnabled(req, res) {
      const model = await AIModel.findByPk(Number(req.params.modelId));
      if (!model) return res.status(404).json({ success: false, code: "AI_MODEL_NOT_FOUND", message: "The requested managed model was not found." });
      if (typeof req.body?.enabled !== "boolean") throw Object.assign(new Error("enabled must be a boolean."), { status: 400, code: "INVALID_ENABLED_VALUE" });
      await model.update({ is_enabled: req.body.enabled ? 1 : 0, updated_at: new Date().toISOString() });
      const provider = await findProvider(model.provider_id);
      return res.status(200).json({ success: true, data: serializeModel(model, provider) });
    },

    async listProviderActivationHistory(req, res) {
      if (!auditModel) {
        throw Object.assign(new Error("Provider activation audit history is unavailable."), {
          status: 503,
          code: "PROVIDER_ACTIVATION_AUDIT_UNAVAILABLE",
        });
      }
      const provider = await findProvider(req.params.providerId);
      const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 20));
      const logs = await auditModel.findAll({
        where: { entity_type: "AI_PROVIDER", entity_id: String(provider.id) },
        order: [["id", "DESC"]],
        limit,
      });
      return res.status(200).json({
        success: true,
        data: logs.map((item) => {
          const row = item.toJSON ? item.toJSON() : item;
          let metadata = {};
          try { metadata = sanitizeConfiguration(JSON.parse(row.metadata_json || "{}")); } catch { metadata = {}; }
          return {
            id: row.id,
            actorUserId: row.actor_user_id,
            action: row.action,
            outcome: row.outcome,
            metadata,
            createdAt: row.created_at,
          };
        }),
      });
    },

    async testModelConnection(req, res) {
      if (!runtimeRegistry || typeof runtimeRegistry.getModel !== "function" || typeof runtimeRegistry.testModel !== "function") {
        throw Object.assign(new Error("Runtime model testing is unavailable."), { status: 503, code: "RUNTIME_MODEL_TESTING_UNAVAILABLE" });
      }
      const modelId = Number(req.params.modelId);
      const model = await AIModel.findByPk(modelId);
      if (!model) return res.status(404).json({ success: false, code: "AI_MODEL_NOT_FOUND", message: "The requested managed model was not found." });
      const provider = await findProvider(model.provider_id);
      const providerSlug = String(provider.slug || "").trim().toLowerCase();
      const modelKey = String(model.model_key || "").trim();
      const runtimeModel = runtimeRegistry.getModel(providerSlug, modelKey);
      const testedAt = new Date().toISOString();
      const persistResult = async ({ success, code, message, latencyMs = null, capability = null, modality = [] }) => {
        const safeMessage = String(message || (success ? "Connection test passed." : "Connection test failed.")).replace(/(api.?key|secret|token|password|authorization)(\\s*[:=]\\s*)[^\\s,;]+/gi, "$1$2[REDACTED]").slice(0, 300);
        await model.update({
          last_test_status: success ? "passed" : "failed",
          last_tested_at: testedAt,
          last_response_ms: Number.isFinite(latencyMs) ? Math.max(0, Math.round(latencyMs)) : null,
          updated_at: testedAt,
        });
        await AIModelTestLog.create({
          model_id: model.id,
          success: success ? 1 : 0,
          response_ms: Number.isFinite(latencyMs) ? Math.max(0, Math.round(latencyMs)) : null,
          message: (code ? "[" + String(code).slice(0, 80) + "] " : "") + safeMessage,
          tested_by: actorId(req),
          tested_at: testedAt,
        });
        return res.status(200).json({
          success: true,
          data: {
            modelId: model.id,
            providerId: provider.id,
            providerSlug,
            modelKey,
            test: { success, code: code || (success ? "CONNECTION_OK" : "CONNECTION_FAILED"), message: safeMessage, latencyMs, testedAt },
            capability: { managed: capability?.managed ?? null, runtime: capability?.runtime ?? null, compatible: capability?.compatible ?? false, modality },
            eligibility: "REFRESH_REQUIRED",
          },
        });
      };

      if (!runtimeModel) {
        return persistResult({
          success: false,
          code: "RUNTIME_MODEL_MISSING",
          message: "This exact model key is not present in the installed runtime adapter catalogue.",
        });
      }

      let managedMetadata = {};
      try { managedMetadata = JSON.parse(model.configuration_json || "{}")?.runtime || {}; } catch { managedMetadata = {}; }
      const managedCapability = String(managedMetadata.capability || "").trim().toLowerCase() || null;
      const runtimeCapability = String(runtimeModel.capability || "").trim().toLowerCase() || null;
      const managedModalities = Array.isArray(managedMetadata.modality) ? managedMetadata.modality.map((item) => String(item).toLowerCase()).sort() : [];
      const runtimeModalities = Array.isArray(runtimeModel.modality) ? runtimeModel.modality.map((item) => String(item).toLowerCase()).sort() : [];
      const modalityCompatible = !managedModalities.length || !runtimeModalities.length
        || managedModalities.some((item) => runtimeModalities.includes(item));
      const capabilityCompatible = !managedCapability || !runtimeCapability || managedCapability === runtimeCapability;
      const capability = {
        managed: managedCapability,
        runtime: runtimeCapability,
        compatible: capabilityCompatible && modalityCompatible,
      };
      if (!capability.compatible) {
        return persistResult({
          success: false,
          code: "MODEL_CAPABILITY_MISMATCH",
          message: "Managed model capability or modality does not match the installed runtime catalogue. Review the model mapping before enabling it.",
          capability,
          modality: runtimeModalities,
        });
      }

      const result = await runtimeRegistry.testModel(providerSlug, modelKey);
      if (!result) {
        return persistResult({
          success: false,
          code: "RUNTIME_MODEL_TEST_UNAVAILABLE",
          message: "The runtime adapter could not resolve a connection test for this model.",
          capability,
          modality: runtimeModalities,
        });
      }
      return persistResult({
        success: result.success === true,
        code: result.code || (result.success ? "CONNECTION_OK" : "CONNECTION_TEST_FAILED"),
        message: result.success ? "Provider connection test passed." : "Provider connection test failed. Review the classified error and provider credentials.",
        latencyMs: result.latencyMs,
        capability,
        modality: runtimeModalities,
      });
    },

    async listTestLogs(req, res) {
      const modelId = Number(req.params.modelId);
      const model = await AIModel.findByPk(modelId);
      if (!model) return res.status(404).json({ success: false, code: "AI_MODEL_NOT_FOUND", message: "The requested managed model was not found." });
      const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 20));
      const logs = await AIModelTestLog.findAll({ where: { model_id: modelId }, order: [["id", "DESC"]], limit });
      return res.status(200).json({ success: true, data: logs.map((item) => {
        const row = item.toJSON ? item.toJSON() : item;
        return { ...row, message: String(row.message || "").replace(/(api.?key|secret|token|password|authorization)(\\s*[:=]\\s*)[^\\s,;]+/gi, "$1$2[REDACTED]").slice(0, 300) };
      }) });
    },
  });
}
