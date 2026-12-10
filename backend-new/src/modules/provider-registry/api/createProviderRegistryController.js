import { randomUUID } from "node:crypto";

const ALLOWED_TYPES = new Set(["cloud", "local", "inference", "aggregator", "other"]);
const MAX_GENERATED = 30;

function actorId(req) {
  return Number(req.auth?.userId ?? req.auth?.id ?? 0) || null;
}
function normalizeProvider(input = {}) {
  const name = String(input.name ?? "").trim().slice(0, 100);
  const slug = String(input.slug ?? input.name ?? "").trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
  const providerType = String(input.providerType ?? input.provider_type ?? "cloud").trim().toLowerCase();
  if (name.length < 2 || !slug) throw Object.assign(new Error("Provider name and a valid slug are required."), { statusCode: 400, code: "PROVIDER_INVALID" });
  if (!ALLOWED_TYPES.has(providerType)) throw Object.assign(new Error("Provider type is not supported."), { statusCode: 400, code: "PROVIDER_TYPE_INVALID" });
  const url = (value) => {
    const text = String(value ?? "").trim();
    if (!text) return null;
    try { const parsed = new URL(text); return parsed.protocol === "https:" ? parsed.toString() : null; }
    catch { return null; }
  };
  const websiteUrl = url(input.websiteUrl ?? input.website_url);
  const documentationUrl = url(input.documentationUrl ?? input.documentation_url);
  if ((input.websiteUrl || input.website_url) && !websiteUrl) throw Object.assign(new Error("Website URL must be a valid HTTPS URL."), { statusCode: 400, code: "PROVIDER_URL_INVALID" });
  if ((input.documentationUrl || input.documentation_url) && !documentationUrl) throw Object.assign(new Error("Documentation URL must be a valid HTTPS URL."), { statusCode: 400, code: "PROVIDER_URL_INVALID" });
  return {
    slug, name, company: String(input.company ?? "").trim().slice(0, 100) || null,
    provider_type: providerType, description: String(input.description ?? "").trim().slice(0, 2000) || null,
    website_url: websiteUrl, documentation_url: documentationUrl,
  };
}
function proposalParseError(message) {
  return Object.assign(new Error(message), { statusCode: 502, code: "AI_PROVIDER_PROPOSAL_INVALID" });
}

function extractJsonObject(reply) {
  let raw = String(reply ?? "").replace(/^\uFEFF/, "").trim();
  const fenced = raw.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) raw = fenced[1].trim();

  try { return JSON.parse(raw); } catch { /* Continue with an embedded JSON object. */ }

  // Find the first complete top-level object without being confused by braces in strings.
  for (let start = raw.indexOf("{"); start >= 0; start = raw.indexOf("{", start + 1)) {
    let depth = 0, inString = false, escaped = false;
    for (let index = start; index < raw.length; index += 1) {
      const char = raw[index];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === "{") depth += 1;
      else if (char === "}") {
        depth -= 1;
        if (depth === 0) {
          const candidate = raw.slice(start, index + 1);
          try { return JSON.parse(candidate); } catch {
            // Recover the common model-output issue: trailing commas before } or ].
            try { return JSON.parse(candidate.replace(/,\s*([}\\]])/g, "$1")); } catch { break; }
          }
        }
      }
    }
  }
  throw proposalParseError("AI returned malformed JSON. No provider records were saved.");
}

function parseGeneratedJson(reply) {
  const value = extractJsonObject(reply);
  if (!value || !Array.isArray(value.providers)) {
    throw proposalParseError("AI response must contain a providers array. No provider records were saved.");
  }
  try {
    return value.providers.slice(0, MAX_GENERATED).map((item) => normalizeProvider(item));
  } catch (error) {
    throw proposalParseError(error.message || "AI returned invalid provider records. No provider records were saved.");
  }
}
function inspectRuntimeAdapter(providerSlug, runtimeRegistry) {
  if (typeof runtimeRegistry?.listProviders !== "function" || typeof runtimeRegistry?.listModels !== "function") {
    return { status: "NOT_CHECKED", registered: false, modelCount: 0, capabilities: [] };
  }
  try {
    const slug = String(providerSlug || "").trim().toLowerCase();
    const adapter = runtimeRegistry.listProviders().find((item) => String(item.id || "").trim().toLowerCase() === slug);
    if (!adapter) return { status: "ADAPTER_NOT_INSTALLED", registered: false, modelCount: 0, capabilities: [] };
    const models = runtimeRegistry.listModels().filter((item) => String(item.providerId || "").trim().toLowerCase() === slug);
    return {
      status: "ADAPTER_INSTALLED",
      registered: true,
      adapterName: adapter.name || slug,
      modelCount: models.length,
      capabilities: [...new Set(models.map((item) => String(item.capability || "").trim().toLowerCase()).filter(Boolean))].sort(),
    };
  } catch {
    return { status: "CHECK_UNAVAILABLE", registered: false, modelCount: 0, capabilities: [] };
  }
}

function safeProvider(row, runtimeRegistry = null) {
  const value = row?.toJSON ? row.toJSON() : row;
  return {
    id: value.id, slug: value.slug, legacy_provider_id: value.legacy_provider_id ?? null, name: value.name, company: value.company,
    provider_type: value.provider_type, description: value.description,
    website_url: value.website_url, documentation_url: value.documentation_url,
    lifecycle_status: value.lifecycle_status, source_verification_status: value.source_verification_status,
    runtimeAdapter: inspectRuntimeAdapter(value.slug, runtimeRegistry),
    created_at: value.created_at, updated_at: value.updated_at,
  };
}

export function createProviderRegistryController({ models, mainAIService, runtimeRegistry = null, managedModels = null } = {}) {
  const Provider = models?.ProviderRegistry;
  const GenerationRun = models?.ProviderRegistryRegenerationRun;
  if (!Provider || !GenerationRun || typeof mainAIService?.generate !== "function") {
    throw new TypeError("Provider registry models and Main AI service are required.");
  }
  const fail = (res, error) => res.status(error.statusCode || 500).json({
    success: false, code: error.code || "PROVIDER_REGISTRY_ERROR",
    message: error.statusCode ? error.message : "Provider registry request failed.",
  });

  return Object.freeze({
    async list(req, res) {
      try {
        const rows = await Provider.findAll({ where: { owner_user_id: null }, order: [["name", "ASC"]] });
        const query = String(req.query?.search ?? "").trim().toLowerCase();
        const providerType = String(req.query?.providerType ?? "").trim().toLowerCase();
        const lifecycleStatus = String(req.query?.lifecycleStatus ?? "").trim().toUpperCase();
        const page = Math.max(1, Number.parseInt(req.query?.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 20));
        const visible = rows.filter((row) => {
          if (row.lifecycle_status === "DELETED") return false;
          if (providerType && String(row.provider_type || "").toLowerCase() !== providerType) return false;
          if (lifecycleStatus && String(row.lifecycle_status || "").toUpperCase() !== lifecycleStatus) return false;
          if (!query) return true;
          return [row.name, row.slug, row.company, row.provider_type, row.description]
            .some((value) => String(value || "").toLowerCase().includes(query));
        });
        const total = visible.length;
        const pages = Math.max(1, Math.ceil(total / limit));
        const start = (page - 1) * limit;
        return res.status(200).json({
          success: true,
          data: visible.slice(start, start + limit).map((row) => safeProvider(row, runtimeRegistry)),
          meta: { total, page, limit, pages, hasNextPage: page < pages, hasPreviousPage: page > 1 },
        });
      } catch (error) { return fail(res, error); }
    },
    async get(req, res) {
      try {
        const row = await Provider.findOne({ where: { id: req.params.providerId, owner_user_id: null } });
        if (!row || row.lifecycle_status === "DELETED") return res.status(404).json({ success: false, code: "PROVIDER_NOT_FOUND", message: "Provider was not found." });
        return res.status(200).json({ success: true, data: safeProvider(row, runtimeRegistry) });
      } catch (error) { return fail(res, error); }
    },
    async create(req, res) {
      try {
        const values = normalizeProvider(req.body);
        const duplicate = await Provider.findOne({ where: { slug: values.slug, owner_user_id: null } });
        if (duplicate) {
          return res.status(409).json({ success: false, code: "PROVIDER_SLUG_ALREADY_EXISTS", message: "A provider with this slug already exists." });
        }
        const now = new Date().toISOString();
        const row = await Provider.create({ id: randomUUID(), owner_user_id: null, ...values, lifecycle_status: "REVIEW", source_verification_status: "UNVERIFIED", created_by: actorId(req), created_at: now, updated_at: now });
        return res.status(201).json({ success: true, message: "Provider saved to registry. It is not activated.", data: safeProvider(row, runtimeRegistry) });
      } catch (error) { return fail(res, error); }
    },
    async update(req, res) {
      try {
        const row = await Provider.findOne({ where: { id: req.params.providerId, owner_user_id: null } });
        if (!row || row.lifecycle_status === "DELETED") return res.status(404).json({ success: false, code: "PROVIDER_NOT_FOUND", message: "Provider was not found." });
        const values = normalizeProvider({ ...row.toJSON(), ...req.body });
        const duplicate = await Provider.findOne({ where: { slug: values.slug, owner_user_id: null } });
        if (duplicate && duplicate.id !== row.id) {
          return res.status(409).json({ success: false, code: "PROVIDER_SLUG_ALREADY_EXISTS", message: "A provider with this slug already exists." });
        }
        await row.update({ ...values, updated_at: new Date().toISOString() });
        return res.status(200).json({ success: true, message: "Provider updated.", data: safeProvider(row, runtimeRegistry) });
      } catch (error) { return fail(res, error); }
    },
    async registerManaged(req, res) {
      const managed = managedModels?.AIProvider;
      if (!managed || managed.sequelize !== Provider.sequelize) {
        return res.status(503).json({
          success: false,
          code: "MANAGED_PROVIDER_REGISTRATION_UNAVAILABLE",
          message: "Managed AI Provider storage is unavailable on the Provider Registry database connection.",
        });
      }
      const row = await Provider.findOne({ where: { id: req.params.providerId, owner_user_id: null } });
      if (!row || row.lifecycle_status === "DELETED") {
        return res.status(404).json({ success: false, code: "PROVIDER_NOT_FOUND", message: "Provider was not found." });
      }
      const adapter = inspectRuntimeAdapter(row.slug, runtimeRegistry);
      if (adapter.status !== "ADAPTER_INSTALLED") {
        return res.status(409).json({
          success: false,
          code: "RUNTIME_ADAPTER_REQUIRED",
          message: "Install and register the provider runtime adapter before managed registration.",
          data: { runtimeAdapter: adapter },
        });
      }

      const transaction = await Provider.sequelize.transaction();
      try {
        const existing = await managed.findOne({
          where: { slug: row.slug },
          transaction,
          lock: transaction.LOCK?.UPDATE,
        });
        if (existing) {
          if (row.legacy_provider_id !== Number(existing.id)) {
            await row.update({ legacy_provider_id: Number(existing.id), updated_at: new Date().toISOString() }, { transaction });
          }
          await transaction.commit();
          return res.status(200).json({
            success: true,
            message: "Provider is already registered in Managed AI Providers. Existing settings were preserved.",
            data: {
              registryProviderId: row.id,
              managedProvider: {
                id: existing.id, slug: existing.slug, name: existing.name,
                is_enabled: existing.is_enabled,
              },
              alreadyRegistered: true,
            },
          });
        }

        const now = new Date().toISOString();
        const created = await managed.create({
          name: row.name,
          slug: row.slug,
          provider_type: row.provider_type || "external",
          base_url: null,
          encrypted_api_key: null,
          encryption_iv: null,
          encryption_auth_tag: null,
          default_model: null,
          is_enabled: 0,
          created_by: actorId(req),
          created_at: now,
          updated_at: now,
        }, { transaction });
        await row.update({ legacy_provider_id: Number(created.id), updated_at: now }, { transaction });
        await transaction.commit();
        return res.status(201).json({
          success: true,
          message: "Provider registered as disabled. Add credentials, map models, test, then activate separately.",
          data: {
            registryProviderId: row.id,
            managedProvider: {
              id: created.id, slug: created.slug, name: created.name,
              is_enabled: created.is_enabled,
            },
            alreadyRegistered: false,
          },
        });
      } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        throw error;
      }
    },
    async generatePreview(req, res) {
      try {
        const scope = String(req.body?.scope ?? "").trim().slice(0, 500);
        if (!actorId(req)) return res.status(401).json({ success: false, code: "AUTH_REQUIRED", message: "Authenticated user context is required." });
        if (!scope) return res.status(400).json({ success: false, code: "DISCOVERY_SCOPE_REQUIRED", message: "Describe which providers AI should discover." });
        const existing = await Provider.findAll({ where: { owner_user_id: null }, attributes: ["id", "slug", "name", "company", "provider_type", "description", "website_url", "documentation_url"] });
        const prompt = [
          "You are an AI provider catalogue researcher. Suggest real AI model/API providers only; do not invent providers, websites or documentation URLs.",
          "Return ONLY JSON in this shape: {\"providers\":[{\"name\":\"Provider name\",\"slug\":\"lowercase-kebab-case\",\"company\":\"Company\",\"providerType\":\"cloud|local|inference|aggregator|other\",\"description\":\"Short factual description\",\"websiteUrl\":\"https://... or empty\",\"documentationUrl\":\"https://... or empty\"}]}",
          "Return at most 30 entries. Use only HTTPS URLs you know confidently; otherwise leave URL empty. No API keys, credentials, pricing claims, activation or setup instructions.",
          "User discovery request: " + scope,
          "Existing registry entries to avoid duplicating: " + JSON.stringify(existing.map((item) => ({ slug: item.slug, name: item.name }))),
        ].join("\n\n");
        let generated = await mainAIService.generate({ message: prompt, responseLanguage: "auto", maxOutputTokens: 3000, thinkingLevel: "medium" });
        let suggestions;
        try {
          suggestions = parseGeneratedJson(generated.reply);
        } catch (firstError) {
          if (firstError.code !== "AI_PROVIDER_PROPOSAL_INVALID") throw firstError;
          // A single bounded retry handles occasional prose, code fences or truncated JSON.
          generated = await mainAIService.generate({
            message: [
              "Regenerate the provider discovery result. Your previous response could not be parsed as JSON.",
              "Return ONLY one valid JSON object, with no Markdown, no comments and no text before or after it.",
              'Use exactly this schema: {"providers":[{"name":"string","slug":"lowercase-kebab-case","company":"string","providerType":"cloud|local|inference|aggregator|other","description":"string","websiteUrl":"HTTPS URL or empty string","documentationUrl":"HTTPS URL or empty string"}]}',
              "Return at most 15 concise, real providers. Do not invent URLs. Use empty strings when uncertain.",
              prompt,
            ].join("\n\n"),
            responseLanguage: "auto",
            maxOutputTokens: 4000,
            thinkingLevel: "medium",
          });
          try {
            suggestions = parseGeneratedJson(generated.reply);
          } catch (retryError) {
            if (retryError.code === "AI_PROVIDER_PROPOSAL_INVALID") {
              throw proposalParseError("Main AI returned malformed JSON twice. No provider records were saved; please retry discovery.");
            }
            throw retryError;
          }
        }
        suggestions = suggestions.map((item) => ({
          ...item,
          runtimeAdapter: inspectRuntimeAdapter(item.slug, runtimeRegistry),
        }));
        const currentBySlug = new Map(existing.map((item) => [item.slug, item]));
        const add = [], update = [], keep = [];
        for (const item of suggestions) {
          const current = currentBySlug.get(item.slug);
          if (!current) add.push(item);
          else if (current.name !== item.name || current.description !== item.description || current.website_url !== item.website_url || current.documentation_url !== item.documentation_url) update.push({ ...item, id: current.id });
          else keep.push({ ...item, id: current.id });
        }
        const preview = { add, update, keep, discovery: { source: generated.provider || "Main AI", model: generated.model || null, sourceVerificationStatus: "UNVERIFIED", generatedAt: new Date().toISOString() } };
        const id = randomUUID();
        await GenerationRun.create({ id, user_id: actorId(req) || 0, status: "PREVIEW", preview_json: JSON.stringify(preview), created_at: new Date().toISOString(), applied_at: null });
        return res.status(200).json({ success: true, message: "AI suggestions generated. Review before saving.", data: { id, ...preview } });
      } catch (error) { return fail(res, error); }
    },
    async applyPreview(req, res) {
      const transaction = await Provider.sequelize.transaction();
      try {
        const run = await GenerationRun.findByPk(req.params.previewId, { transaction, lock: transaction.LOCK?.UPDATE });
        if (!run || Number(run.user_id) !== actorId(req)) {
          await transaction.rollback();
          return res.status(404).json({ success: false, code: "PROVIDER_PREVIEW_NOT_FOUND", message: "Provider preview was not found." });
        }
        if (run.status !== "PREVIEW") {
          await transaction.rollback();
          return res.status(409).json({ success: false, code: "PROVIDER_PREVIEW_ALREADY_PROCESSED", message: "This preview has already been applied or dismissed." });
        }
        const preview = JSON.parse(run.preview_json);
        const saved = [];
        for (const item of [...(preview.add || []), ...(preview.update || [])]) {
          const values = normalizeProvider(item);
          const existing = await Provider.findOne({ where: { slug: values.slug, owner_user_id: null }, transaction });
          if (existing) {
            await existing.update({ ...values, source_verification_status: "UNVERIFIED", updated_at: new Date().toISOString() }, { transaction });
            saved.push(safeProvider(existing, runtimeRegistry));
          } else {
            const row = await Provider.create({ id: randomUUID(), owner_user_id: null, ...values, lifecycle_status: "REVIEW", source_verification_status: "UNVERIFIED", created_by: actorId(req), created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, { transaction });
            saved.push(safeProvider(row, runtimeRegistry));
          }
        }
        await run.update({ status: "APPLIED", applied_at: new Date().toISOString() }, { transaction });
        await transaction.commit();
        return res.status(200).json({ success: true, message: "Reviewed AI suggestions saved to Provider Registry. Nothing was activated.", data: { saved, total: saved.length } });
      } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        return fail(res, error);
      }
    },
  });
}
