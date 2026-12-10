import { randomUUID } from "node:crypto";

function registryError(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

function toJson(value, fallback = {}) {
  if (value === undefined || value === null || value === "") return JSON.stringify(fallback);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return JSON.stringify(parsed);
    } catch {
      throw registryError("JSON fields must contain valid JSON.", 400);
    }
  }
  if (typeof value !== "object" || Array.isArray(value)) {
    throw registryError("JSON fields must be objects.", 400);
  }
  return JSON.stringify(value);
}

function cleanText(value, field, maxLength, { required = false } = {}) {
  const result = typeof value === "string" ? value.trim() : "";
  if (required && !result) throw registryError(`${field} is required.`, 400);
  if (result.length > maxLength) throw registryError(`${field} is too long.`, 400);
  return result || null;
}

function normalizeSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function safeUrl(value, field) {
  const raw = cleanText(value, field, 1000);
  if (!raw) return null;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw registryError(`${field} must be a valid HTTPS URL.`, 400);
  }
  if (parsed.protocol !== "https:") {
    throw registryError(`${field} must use HTTPS.`, 400);
  }
  return parsed.toString();
}

function parseJson(value) {
  try {
    return JSON.parse(value || "{}");
  } catch {
    return {};
  }
}

function hasGeminiProjectSetup(provider) {
  return /gemini/i.test([provider?.name, provider?.slug, provider?.company].filter(Boolean).join(" "));
}

function getProviderIntegrationStatus(provider) {
  return hasGeminiProjectSetup(provider) ? "INTEGRATED" : "NOT_INTEGRATED";
}

function getVersionIntegrationStatus(provider, version) {
  if (!hasGeminiProjectSetup(provider)) return "NOT_INTEGRATED";
  const key = String(version?.version_key || "").trim().toLowerCase();
  const configuredChatModel = String(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim().toLowerCase();
  if (version?.version_type === "API" && key === "v1beta") return "INTEGRATED";
  if (version?.version_type === "MODEL" && [configuredChatModel, "gemini-embedding-001"].includes(key)) return "INTEGRATED";
  return "NOT_INTEGRATED";
}

export function syncLegacyProviders(database) {
  const legacyProviders = database.prepare(`
    SELECT id, name, slug, provider_type, is_enabled
    FROM ai_providers
    ORDER BY id
  `).all();

  const insert = database.prepare(`
    INSERT OR IGNORE INTO provider_registry (
      id, owner_user_id, legacy_provider_id, slug, name, company,
      provider_type, description, lifecycle_status, source_verification_status
    ) VALUES (?, NULL, ?, ?, ?, NULL, ?, ?, ?, 'UNVERIFIED')
  `);
  const update = database.prepare(`
    UPDATE provider_registry SET
      name = ?, provider_type = ?,
      lifecycle_status = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE legacy_provider_id = ?
  `);

  const transaction = database.transaction((rows) => {
    for (const provider of rows) {
      const legacyStatus = "ACTIVE";
      insert.run(
        `legacy-provider-${provider.id}`,
        provider.id,
        `legacy-provider-${provider.id}`,
        provider.name,
        provider.provider_type || "cloud",
        "Mirrored from the existing runtime Provider record. Runtime credentials remain in the protected AI Provider configuration.",
        legacyStatus,
      );
      update.run(provider.name, provider.provider_type || "cloud", legacyStatus, provider.id);
    }
  });
  transaction(legacyProviders);

  // Mirror the existing Model Registry as read-only MODEL versions. The
  // original ai_models rows remain authoritative for runtime selection.
  const legacyModels = database.prepare(`
    SELECT m.id, m.provider_id, m.model_key, m.display_name, m.version_label,
           m.configuration_json
    FROM ai_models m
    ORDER BY m.id
  `).all();
  const insertModel = database.prepare(`
    INSERT OR IGNORE INTO provider_registry_versions (
      id, provider_registry_id, version_type, version_key, display_name,
      configuration_json, availability_status, running_status,
      lifecycle_status, source_verification_status
    )
    SELECT ?, pr.id, 'MODEL', ?, ?, ?, 'UNKNOWN', 'UNKNOWN',
           'ACTIVE', 'UNVERIFIED'
    FROM provider_registry pr
    WHERE pr.legacy_provider_id = ?
  `);
  for (const model of legacyModels) {
    insertModel.run(
      `legacy-ai-model-${model.id}`,
      model.model_key,
      model.display_name || model.model_key,
      model.configuration_json || "{}",
      model.provider_id,
    );
  }

  // The repository's existing Gemini setup inventory records v1beta as the
  // SDK API version. Mirror it as unverified catalogue metadata, not as a
  // claim that this endpoint is currently reachable.
  const insertGeminiApiVersion = database.prepare(`
    INSERT OR IGNORE INTO provider_registry_versions (
      id, provider_registry_id, version_type, version_key, display_name,
      documentation_url, source_url, setup_json, availability_status,
      running_status, lifecycle_status, source_verification_status
    )
    SELECT ?, pr.id, 'API', 'v1beta', 'Gemini API v1beta',
      'https://ai.google.dev/gemini-api/docs',
      'https://ai.google.dev/gemini-api/docs',
      '{"sdk":"@google/genai","source":"existing repository Provider Setups inventory"}',
      'UNKNOWN', 'UNKNOWN', 'ACTIVE', 'UNVERIFIED'
    FROM provider_registry pr
    WHERE pr.legacy_provider_id = ? AND lower(pr.name) LIKE '%gemini%'
  `);
  for (const provider of legacyProviders) {
    insertGeminiApiVersion.run(`legacy-gemini-api-${provider.id}`, provider.id);
  }
  return legacyProviders.length;
}

function getProviderRow(database, providerId) {
  return database.prepare(`
    SELECT * FROM provider_registry
    WHERE id = ? AND lifecycle_status != 'DELETED'
  `).get(providerId);
}

function assertProviderManageAccess(provider, actor) {
  if (!provider) throw registryError("Provider not found.", 404);
  if (provider.owner_user_id !== null && Number(provider.owner_user_id) !== Number(actor.id)) {
    throw registryError("You cannot manage another user's personal Provider.", 403);
  }
  if (provider.owner_user_id === null) {
    throw registryError("Shared runtime Providers are read-only. Add a personal copy to customize it.", 409);
  }
}

export function listProviderRegistry(database, actor) {
  syncLegacyProviders(database);
  const providers = database.prepare(`
    SELECT pr.*,
      (SELECT COUNT(*) FROM provider_registry_versions v
        WHERE v.provider_registry_id = pr.id AND v.lifecycle_status != 'DELETED') AS version_count,
      (SELECT COUNT(*) FROM provider_registry_references r
        WHERE r.provider_registry_id = pr.id AND r.is_active = 1)
      + CASE WHEN pr.legacy_provider_id IS NULL THEN 0 ELSE
        (SELECT COUNT(*) FROM ai_profiles ap WHERE ap.provider_id = pr.legacy_provider_id)
        END AS active_reference_count
    FROM provider_registry pr
    WHERE pr.lifecycle_status != 'DELETED'
      AND (pr.owner_user_id IS NULL OR pr.owner_user_id = ?)
    ORDER BY CASE WHEN lower(pr.name) LIKE '%gemini%' OR lower(pr.slug) LIKE '%gemini%' THEN 0 ELSE 1 END, CASE WHEN pr.owner_user_id IS NULL THEN 0 ELSE 1 END, pr.name COLLATE NOCASE
  `).all(Number(actor.id));

  return providers.map((provider) => ({
    ...provider,
    scope: provider.owner_user_id === null ? "SHARED" : "PERSONAL",
    integration_status: getProviderIntegrationStatus(provider),
    canManage: provider.owner_user_id !== null && Number(provider.owner_user_id) === Number(actor.id),
  }));
}

export function getProviderRegistryDetails(database, providerId, actor) {
  const provider = getProviderRow(database, providerId);
  if (!provider || (provider.owner_user_id !== null && Number(provider.owner_user_id) !== Number(actor.id))) {
    throw registryError("Provider not found.", 404);
  }
  const versions = database.prepare(`
    SELECT * FROM provider_registry_versions
    WHERE provider_registry_id = ? AND lifecycle_status != 'DELETED'
    ORDER BY version_type, version_key
  `).all(providerId).map((version) => ({
    ...version,
    integration_status: getVersionIntegrationStatus(provider, version),
    setup: parseJson(version.setup_json),
    configuration: parseJson(version.configuration_json),
    compatibility: parseJson(version.compatibility_json),
  })).sort((left, right) => {
    if (left.integration_status === right.integration_status) {
      return left.version_type.localeCompare(right.version_type) || left.version_key.localeCompare(right.version_key);
    }
    return left.integration_status === "INTEGRATED" ? -1 : 1;
  });
  return {
    ...provider,
    scope: provider.owner_user_id === null ? "SHARED" : "PERSONAL",
    integration_status: getProviderIntegrationStatus(provider),
    // Shared runtime Providers are read-only in this registry for every role.
    // Master Admin changes runtime configuration only through protected AI Provider settings.
    canManage: provider.owner_user_id !== null
      && Number(provider.owner_user_id) === Number(actor.id),
    versions,
  };
}

export function createProviderRegistryEntry(database, actor, input = {}) {
  const name = cleanText(input.name, "Provider name", 120, { required: true });
  const slug = normalizeSlug(input.slug || name);
  if (!slug) throw registryError("A valid Provider slug is required.", 400);
  const providerType = cleanText(input.providerType || "cloud", "Provider type", 40, { required: true });
  const websiteUrl = safeUrl(input.websiteUrl, "Website URL");
  const documentationUrl = safeUrl(input.documentationUrl, "Documentation URL");

  const id = randomUUID();
  try {
    database.prepare(`
      INSERT INTO provider_registry (
        id, owner_user_id, slug, name, company, provider_type,
        description, website_url, documentation_url, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, Number(actor.id), slug, name,
      cleanText(input.company, "Company", 120),
      providerType,
      cleanText(input.description, "Description", 2000),
      websiteUrl, documentationUrl, Number(actor.id),
    );
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) {
      throw registryError("A Provider with this slug already exists in your registry.", 409);
    }
    throw error;
  }
  return getProviderRegistryDetails(database, id, actor);
}

export function updateProviderRegistryEntry(database, actor, providerId, input = {}) {
  const provider = getProviderRow(database, providerId);
  assertProviderManageAccess(provider, actor);
  if (provider.owner_user_id === null) {
    throw registryError("Shared runtime Providers cannot be edited from the catalogue. Use the protected AI Provider settings.", 409);
  }

  const name = cleanText(input.name ?? provider.name, "Provider name", 120, { required: true });
  const slug = normalizeSlug(input.slug ?? provider.slug ?? name);
  const websiteUrl = input.websiteUrl === undefined ? provider.website_url : safeUrl(input.websiteUrl, "Website URL");
  const documentationUrl = input.documentationUrl === undefined ? provider.documentation_url : safeUrl(input.documentationUrl, "Documentation URL");

  try {
    database.prepare(`
      UPDATE provider_registry SET
        slug = ?, name = ?, company = ?, provider_type = ?, description = ?,
        website_url = ?, documentation_url = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND owner_user_id = ?
    `).run(
      slug, name,
      input.company === undefined ? provider.company : cleanText(input.company, "Company", 120),
      input.providerType === undefined ? provider.provider_type : cleanText(input.providerType, "Provider type", 40, { required: true }),
      input.description === undefined ? provider.description : cleanText(input.description, "Description", 2000),
      websiteUrl, documentationUrl, providerId, Number(actor.id),
    );
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) {
      throw registryError("A Provider with this slug already exists in your registry.", 409);
    }
    throw error;
  }
  return getProviderRegistryDetails(database, providerId, actor);
}

export function deleteProviderRegistryEntry(database, actor, providerId) {
  const provider = getProviderRow(database, providerId);
  assertProviderManageAccess(provider, actor);
  if (provider.owner_user_id === null) {
    throw registryError("Shared runtime Providers cannot be deleted from the catalogue.", 409);
  }

  const references = database.prepare(`
    SELECT COUNT(*) AS total FROM provider_registry_references
    WHERE provider_registry_id = ? AND is_active = 1
  `).get(providerId).total;
  const versionReferences = database.prepare(`
    SELECT COUNT(*) AS total
    FROM provider_registry_references r
    JOIN provider_registry_versions v ON v.id = r.version_registry_id
    WHERE v.provider_registry_id = ? AND r.is_active = 1
  `).get(providerId).total;
  if (references > 0 || versionReferences > 0) {
    throw registryError("This Provider or one of its Versions is referenced by user resources. Remove or migrate those references before deleting it.", 409);
  }

  const transaction = database.transaction(() => {
    database.prepare(`
      UPDATE provider_registry_versions
      SET lifecycle_status = 'DELETED', updated_at = CURRENT_TIMESTAMP
      WHERE provider_registry_id = ?
    `).run(providerId);
    database.prepare(`
      UPDATE provider_registry
      SET lifecycle_status = 'DELETED', updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND owner_user_id = ?
    `).run(providerId, Number(actor.id));
  });
  transaction();
  return { id: providerId, deleted: true };
}

export function createProviderVersion(database, actor, providerId, input = {}) {
  const provider = getProviderRow(database, providerId);
  assertProviderManageAccess(provider, actor);

  const versionType = String(input.versionType || "").toUpperCase();
  if (!["API", "MODEL"].includes(versionType)) {
    throw registryError("Version type must be API or MODEL.", 400);
  }
  const versionKey = cleanText(input.versionKey, "Version key", 160, { required: true });
  const displayName = cleanText(input.displayName || versionKey, "Display name", 160, { required: true });
  const id = randomUUID();

  try {
    database.prepare(`
      INSERT INTO provider_registry_versions (
        id, provider_registry_id, version_type, version_key, display_name,
        setup_json, documentation_url, configuration_json, compatibility_json,
        availability_status, running_status, source_url, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, providerId, versionType, versionKey, displayName,
      toJson(input.setup), safeUrl(input.documentationUrl, "Documentation URL"),
      toJson(input.configuration), toJson(input.compatibility),
      "UNKNOWN",
      "UNKNOWN",
      safeUrl(input.sourceUrl, "Source URL"), Number(actor.id),
    );
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) {
      throw registryError("This version already exists for the selected Provider.", 409);
    }
    throw error;
  }
  return database.prepare("SELECT * FROM provider_registry_versions WHERE id = ?").get(id);
}

export function updateProviderVersion(database, actor, providerId, versionId, input = {}) {
  const provider = getProviderRow(database, providerId);
  assertProviderManageAccess(provider, actor);
  const version = database.prepare(`
    SELECT * FROM provider_registry_versions
    WHERE id = ? AND provider_registry_id = ? AND lifecycle_status != 'DELETED'
  `).get(versionId, providerId);
  if (!version) throw registryError("Provider Version not found.", 404);
  if (provider.owner_user_id === null) {
    throw registryError("Shared runtime Provider Versions are read-only.", 409);
  }

  const versionType = String(input.versionType ?? version.version_type).toUpperCase();
  if (!["API", "MODEL"].includes(versionType)) throw registryError("Version type must be API or MODEL.", 400);
  database.prepare(`
    UPDATE provider_registry_versions SET
      version_type = ?, version_key = ?, display_name = ?, setup_json = ?,
      documentation_url = ?, configuration_json = ?, compatibility_json = ?,
      availability_status = ?, running_status = ?, source_url = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    versionType,
    cleanText(input.versionKey ?? version.version_key, "Version key", 160, { required: true }),
    cleanText(input.displayName ?? version.display_name, "Display name", 160, { required: true }),
    input.setup === undefined ? version.setup_json : toJson(input.setup),
    input.documentationUrl === undefined ? version.documentation_url : safeUrl(input.documentationUrl, "Documentation URL"),
    input.configuration === undefined ? version.configuration_json : toJson(input.configuration),
    input.compatibility === undefined ? version.compatibility_json : toJson(input.compatibility),
    version.availability_status,
    version.running_status,
    input.sourceUrl === undefined ? version.source_url : safeUrl(input.sourceUrl, "Source URL"),
    versionId,
  );
  return database.prepare("SELECT * FROM provider_registry_versions WHERE id = ?").get(versionId);
}


export function getProviderVersionDetails(database, actor, providerId, versionId) {
  const provider = getProviderRow(database, providerId);
  if (!provider || (provider.owner_user_id !== null && Number(provider.owner_user_id) !== Number(actor.id))) {
    throw registryError("Provider not found.", 404);
  }
  const version = database.prepare(`
    SELECT * FROM provider_registry_versions
    WHERE id = ? AND provider_registry_id = ? AND lifecycle_status != 'DELETED'
  `).get(versionId, providerId);
  if (!version) throw registryError("Provider Version not found.", 404);
  const details = database.prepare("SELECT * FROM provider_version_details WHERE version_id = ?").get(versionId);
  const history = database.prepare(`
    SELECT id, generation_status, change_type, created_at
    FROM provider_version_details_history WHERE version_id = ?
    ORDER BY created_at DESC, id DESC LIMIT 20
  `).all(versionId);
  return {
    provider: { id: provider.id, name: provider.name, slug: provider.slug, scope: provider.scope },
    version: {
      ...version,
      setup: parseJson(version.setup_json),
      configuration: parseJson(version.configuration_json),
      compatibility: parseJson(version.compatibility_json),
    },
    details: details ? parseJson(details.details_json) : null,
    generationStatus: details?.generation_status || "NOT_GENERATED",
    generatedAt: details?.generated_at || null,
    updatedAt: details?.updated_at || null,
    history,
    canEdit: (provider.owner_user_id !== null && Number(provider.owner_user_id) === Number(actor.id)) || actor.isMasterAdmin === true,
    canGenerateDetails: (provider.owner_user_id !== null && Number(provider.owner_user_id) === Number(actor.id)) || actor.isMasterAdmin === true,
  };
}

export function saveProviderVersionDetails(database, actor, providerId, versionId, input = {}) {
  const provider = getProviderRow(database, providerId);
  if (!provider) throw registryError("Provider not found.", 404);
  if (provider.owner_user_id === null && actor.isMasterAdmin !== true) {
    throw registryError("Only the Master Admin can save details for a shared Provider Version.", 403);
  }
  if (provider.owner_user_id !== null && Number(provider.owner_user_id) !== Number(actor.id)) {
    throw registryError("You cannot manage another user's personal Provider.", 403);
  }
  const version = database.prepare(`
    SELECT id FROM provider_registry_versions
    WHERE id = ? AND provider_registry_id = ? AND lifecycle_status != 'DELETED'
  `).get(versionId, providerId);
  if (!version) throw registryError("Provider Version not found.", 404);
  const current = database.prepare("SELECT details_json, generation_status FROM provider_version_details WHERE version_id = ?").get(versionId);
  const currentDetails = current ? parseJson(current.details_json) : {};
  let details;
  if (typeof input.section === "string") {
    const allowedSections = ["overview", "api", "bindings", "documentation", "setup", "compatibility", "verification"];
    if (!allowedSections.includes(input.section)) throw registryError("Unknown Version details section.", 400);
    const sectionValue = input.value;
    if (sectionValue === undefined) throw registryError("Section value is required.", 400);
    if (typeof input.field !== "string") {
      if (input.section === "overview" && typeof sectionValue !== "string") throw registryError("Overview must be text.", 400);
      if (input.section !== "overview" && (!sectionValue || typeof sectionValue !== "object" || Array.isArray(sectionValue))) {
        throw registryError("This section must contain a JSON object.", 400);
      }
    }
    if (typeof input.field === "string") {
      const allowedFields = {
        overview: ["overviewText", "usage", "useCases", "capabilities", "strengths", "limitations"],
        api: ["baseUrl", "apiVersion", "endpoints", "authentication", "headers", "queryParameters", "requestParameters"],
        bindings: ["sdkPackages", "methods", "parameterMappings", "requestSchema", "responseSchema", "examples"],
        documentation: ["officialUrls", "setupGuide", "examples", "errorCodes", "rateLimits", "pricing"],
        setup: ["installCommands", "environmentVariables", "configuration", "prerequisites", "stepByStep"],
        compatibility: ["languages", "runtimeRequirements", "supportedPlatforms", "dependencies", "notes"],
        verification: ["status", "sources", "unknowns", "verificationChecklist", "warnings"],
      };
      if (!allowedFields[input.section]?.includes(input.field)) throw registryError("Unknown Version detail field.", 400);
      const arrayFields = new Set([
        "api.endpoints", "api.authentication", "api.headers", "api.queryParameters", "api.requestParameters",
        "bindings.sdkPackages", "bindings.methods", "bindings.parameterMappings", "bindings.examples",
        "documentation.officialUrls", "documentation.setupGuide", "documentation.examples", "documentation.errorCodes",
        "setup.installCommands", "setup.environmentVariables", "setup.prerequisites", "setup.stepByStep",
        "compatibility.languages", "compatibility.runtimeRequirements", "compatibility.supportedPlatforms",
        "compatibility.dependencies", "compatibility.notes", "verification.sources", "verification.unknowns",
        "verification.verificationChecklist", "verification.warnings",
      ]);
      const isArrayField = arrayFields.has(input.section + "." + input.field);
      if (isArrayField !== (input.appendToArray === true)) {
        throw registryError(isArrayField ? "This detail must be appended as one item." : "This detail does not support array append.", 400);
      }
      if (isArrayField && (input.value === null || input.value === undefined)) throw registryError("A non-empty detail item is required.", 400);
      const currentSection = input.section === "overview"
        ? (typeof currentDetails.overview === "string" ? { overviewText: currentDetails.overview } : (currentDetails.overview || {}))
        : (currentDetails[input.section] || {});
      const fieldValue = isArrayField
        ? [...(Array.isArray(currentSection?.[input.field]) ? currentSection[input.field] : []), input.value]
        : input.value;
      const nextSection = { ...currentSection, [input.field]: fieldValue };
      if (input.value === undefined) throw registryError("Field value is required.", 400);
      if (input.section === "overview" && typeof input.value !== "string") throw registryError("Overview detail fields must be text.", 400);
      if (!nextSection || typeof nextSection !== "object" || Array.isArray(nextSection)) {
        throw registryError("Section data must be an object.", 400);
      }
      details = { ...currentDetails, [input.section]: nextSection };
    } else {
      details = { ...currentDetails, [input.section]: sectionValue };
    }
  } else {
    const detailsJson = toJson(input.details, {});
    details = JSON.parse(detailsJson);
  }
  const detailsJson = JSON.stringify(details);
  const allowedStatus = input.generationStatus === "REVIEWED" ? "REVIEWED" : "UNVERIFIED";
  const changeType = input.changeType === "REGENERATED" ? "REGENERATED" : "GENERATED";
  const transaction = database.transaction(() => {
    if (current) {
      database.prepare(`
        INSERT INTO provider_version_details_history (version_id, details_json, generation_status, change_type, changed_by)
        VALUES (?, ?, ?, ?, ?)
      `).run(versionId, current.details_json, current.generation_status, changeType, Number(actor.id));
      database.prepare(`
        UPDATE provider_version_details SET details_json = ?, generation_status = ?,
          generated_by = ?, generated_at = CURRENT_TIMESTAMP, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE version_id = ?
      `).run(JSON.stringify(details), allowedStatus, Number(actor.id), Number(actor.id), versionId);
    } else {
      database.prepare(`
        INSERT INTO provider_version_details (version_id, details_json, generation_status, generated_by, generated_at, updated_by)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
      `).run(versionId, JSON.stringify(details), allowedStatus, Number(actor.id), Number(actor.id));
    }
    database.prepare(`
      INSERT INTO provider_version_details_history (version_id, details_json, generation_status, change_type, changed_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(versionId, JSON.stringify(details), allowedStatus, changeType, Number(actor.id));
  });
  transaction();
  return getProviderVersionDetails(database, actor, providerId, versionId);
}

export function deleteProviderVersion(database, actor, providerId, versionId) {
  const provider = getProviderRow(database, providerId);
  assertProviderManageAccess(provider, actor);
  if (provider.owner_user_id === null) throw registryError("Shared Provider Versions are read-only.", 409);

  const references = database.prepare(`
    SELECT COUNT(*) AS total FROM provider_registry_references
    WHERE version_registry_id = ? AND is_active = 1
  `).get(versionId).total;
  if (references > 0) {
    throw registryError("This Version is referenced by user resources and cannot be deleted.", 409);
  }
  const result = database.prepare(`
    UPDATE provider_registry_versions
    SET lifecycle_status = 'DELETED', updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND provider_registry_id = ? AND lifecycle_status != 'DELETED'
  `).run(versionId, providerId);
  if (!result.changes) throw registryError("Provider Version not found.", 404);
  return { id: versionId, deleted: true };
}

export function createRegenerationPreview(database, actor, candidates = []) {
  if (!Array.isArray(candidates) || candidates.length > 100) {
    throw registryError("Regeneration candidates must be an array with at most 100 entries.", 400);
  }
  const existing = listProviderRegistry(database, actor);
  const own = existing.filter((item) => item.owner_user_id === Number(actor.id));
  const bySlug = new Map(existing.map((item) => [item.slug, item]));

  const normalizedCandidates = candidates.map((candidate) => {
    const name = cleanText(candidate?.name, "Candidate Provider name", 120, { required: true });
    const slug = normalizeSlug(candidate?.slug || name);
    if (!slug) throw registryError("A valid candidate Provider slug is required.", 400);
    return {
      slug,
      name,
      company: cleanText(candidate?.company, "Company", 120),
      providerType: candidate?.providerType ? cleanText(candidate.providerType, "Provider type", 40) : null,
      description: cleanText(candidate?.description, "Description", 2000),
      websiteUrl: safeUrl(candidate?.websiteUrl, "Website URL"),
      documentationUrl: safeUrl(candidate?.documentationUrl, "Documentation URL"),
      sourceVerificationStatus: "UNVERIFIED",
      versions: (Array.isArray(candidate?.versions) ? candidate.versions.slice(0, 100) : []).map((version) => {
        const versionType = String(version?.versionType || "").toUpperCase();
        if (!["API", "MODEL"].includes(versionType)) {
          throw registryError("Discovered Version type must be API or MODEL.", 400);
        }
        return {
          versionType,
          versionKey: cleanText(version?.versionKey, "Discovered Version key", 160, { required: true }),
          displayName: cleanText(version?.displayName || version?.versionKey, "Discovered Version display name", 160, { required: true }),
          documentationUrl: safeUrl(version?.documentationUrl, "Version documentation URL"),
          sourceUrl: safeUrl(version?.sourceUrl, "Version source URL"),
        };
      }),
    };
  });

  const add = [];
  const update = [];
  const keep = [];
  const seenCandidateSlugs = new Set();
  const reservedSlugs = new Set(
    database.prepare("SELECT slug FROM provider_registry WHERE owner_user_id = ?")
      .all(Number(actor.id))
      .map((row) => row.slug)
  );

  for (const candidate of normalizedCandidates) {
    if (seenCandidateSlugs.has(candidate.slug)) {
      keep.push({
        slug: candidate.slug,
        name: candidate.name,
        reason: "Another generated Provider name resolves to the same slug; duplicate skipped.",
      });
      continue;
    }
    seenCandidateSlugs.add(candidate.slug);

    const current = bySlug.get(candidate.slug);
    if (!current) {
      if (reservedSlugs.has(candidate.slug)) {
        keep.push({
          slug: candidate.slug,
          name: candidate.name,
          reason: "This slug is already reserved by an existing or previously deleted Provider.",
        });
        continue;
      }
      reservedSlugs.add(candidate.slug);
      add.push(candidate);
      continue;
    }
    if (current.owner_user_id === null) {
      keep.push({ slug: candidate.slug, name: current.name, reason: "Shared Provider is managed by Master Admin." });
      continue;
    }
    if (Number(current.owner_user_id) !== Number(actor.id)) {
      keep.push({ slug: candidate.slug, name: current.name, reason: "Provider belongs to another user." });
      continue;
    }
    const existingVersions = database.prepare(`
      SELECT id, version_type, version_key, display_name, documentation_url, source_url
      FROM provider_registry_versions
      WHERE provider_registry_id = ? AND lifecycle_status != 'DELETED'
    `).all(current.id);
    const versionByKey = new Map(existingVersions.map((version) => [`${version.version_type}:${version.version_key}`, version]));
    const versionsToAdd = [];
    const versionsToUpdate = [];
    for (const version of candidate.versions) {
      const existingVersion = versionByKey.get(`${version.versionType}:${version.versionKey}`);
      if (!existingVersion) {
        versionsToAdd.push(version);
        continue;
      }
      const versionChanged = existingVersion.display_name !== version.displayName
        || (existingVersion.documentation_url || null) !== version.documentationUrl
        || (existingVersion.source_url || null) !== version.sourceUrl;
      if (versionChanged) versionsToUpdate.push({ ...version, id: existingVersion.id });
    }
    const providerChanged = current.name !== candidate.name;
    const item = { ...candidate, versionsToAdd, versionsToUpdate };
    (providerChanged || versionsToAdd.length || versionsToUpdate.length ? update : keep).push(item);
  }

  const discoveredSlugs = new Set(normalizedCandidates.map((item) => item.slug));
  const notReturned = own
    .filter((item) => !discoveredSlugs.has(item.slug))
    .map((item) => ({
      id: item.id,
      slug: item.slug,
      name: item.name,
      action: "KEEP",
      reason: "Absence from discovery is not proof that a Provider is discontinued.",
    }));

  const preview = {
    summary: { add: add.length, update: update.length, keep: keep.length + notReturned.length, remove: 0, versionsAdded: add.reduce((total, item) => total + (item.versions?.length || 0), 0) + update.reduce((total, item) => total + (item.versionsToAdd?.length || 0), 0), versionsUpdated: update.reduce((total, item) => total + (item.versionsToUpdate?.length || 0), 0) },
    add,
    update,
    keep: [...keep, ...notReturned],
    remove: [],
    warnings: [
      "Candidate information is unverified until official documentation is checked.",
      "No Provider is removed only because it was absent from the generated list.",
      "Shared runtime Providers and their existing IDs are never changed by a personal regeneration.",
    ],
  };

  const runId = randomUUID();
  database.prepare(`
    INSERT INTO provider_registry_regeneration_runs (id, user_id, status, preview_json)
    VALUES (?, ?, 'PREVIEW', ?)
  `).run(runId, Number(actor.id), JSON.stringify(preview));
  return { id: runId, ...preview };
}

export function applyRegenerationPreview(database, actor, runId) {
  const run = database.prepare(`
    SELECT * FROM provider_registry_regeneration_runs
    WHERE id = ? AND user_id = ? AND status = 'PREVIEW'
  `).get(runId, Number(actor.id));
  if (!run) throw registryError("Regeneration preview not found or already applied.", 404);

  const preview = JSON.parse(run.preview_json);
  let added = 0;
  let updated = 0;
  const transaction = database.transaction(() => {
    for (const item of preview.add) {
      // The unique index includes soft-deleted rows too. Re-check every row
      // at apply time, and safely skip any slug that has since been reserved.
      const existing = database.prepare(`
        SELECT id FROM provider_registry
        WHERE owner_user_id = ? AND slug = ?
      `).get(Number(actor.id), item.slug);
      if (existing) continue;
      const id = randomUUID();
      database.prepare(`
        INSERT INTO provider_registry (
          id, owner_user_id, slug, name, company, provider_type, description,
          website_url, documentation_url, source_verification_status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED', ?)
      `).run(id, Number(actor.id), item.slug, item.name, item.company, item.providerType || "cloud", item.description, item.websiteUrl, item.documentationUrl, Number(actor.id));
      added += 1;
      for (const version of item.versions || []) {
        const versionType = String(version?.versionType || "").toUpperCase();
        const versionKey = cleanText(version?.versionKey, "Version key", 160);
        if (!["API", "MODEL"].includes(versionType) || !versionKey) continue;
        database.prepare(`
          INSERT OR IGNORE INTO provider_registry_versions (
            id, provider_registry_id, version_type, version_key, display_name,
            documentation_url, source_url, source_verification_status, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED', ?)
        `).run(randomUUID(), id, versionType, versionKey, cleanText(version?.displayName || versionKey, "Display name", 160), safeUrl(version?.documentationUrl, "Version documentation URL"), safeUrl(version?.sourceUrl, "Version source URL"), Number(actor.id));
      }
    }

    for (const item of preview.update) {
      const current = database.prepare(`
        SELECT id FROM provider_registry
        WHERE owner_user_id = ? AND slug = ? AND lifecycle_status != 'DELETED'
      `).get(Number(actor.id), item.slug);
      if (!current) continue;
      database.prepare(`
        UPDATE provider_registry SET
          name = ?, company = COALESCE(?, company), provider_type = COALESCE(?, provider_type),
          description = COALESCE(?, description), website_url = COALESCE(?, website_url),
          documentation_url = COALESCE(?, documentation_url), updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND owner_user_id = ?
      `).run(item.name, item.company, item.providerType, item.description, item.websiteUrl, item.documentationUrl, current.id, Number(actor.id));

      for (const version of item.versionsToAdd || []) {
        database.prepare(`
          INSERT OR IGNORE INTO provider_registry_versions (
            id, provider_registry_id, version_type, version_key, display_name,
            documentation_url, source_url, source_verification_status, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED', ?)
        `).run(randomUUID(), current.id, version.versionType, version.versionKey, version.displayName, version.documentationUrl, version.sourceUrl, Number(actor.id));
      }
      updated += 1;
      for (const version of item.versionsToUpdate || []) {
        database.prepare(`
          UPDATE provider_registry_versions SET
            display_name = ?, documentation_url = ?, source_url = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND provider_registry_id = ?
        `).run(version.displayName, version.documentationUrl, version.sourceUrl, version.id, current.id);
      }
    }

    database.prepare(`
      UPDATE provider_registry_regeneration_runs
      SET status = 'APPLIED', applied_at = CURRENT_TIMESTAMP
      WHERE id = ? AND user_id = ?
    `).run(runId, Number(actor.id));
  });
  transaction();
  return { id: runId, applied: true, added, updated, skipped: Math.max(0, preview.add.length - added), versionsAdded: preview.summary.versionsAdded || 0, versionsUpdated: preview.summary.versionsUpdated || 0, removed: 0 };
}


export function applyGeneratedProviderVersions(database, actor, providerId, candidates = []) {
  const provider = getProviderRow(database, providerId);
  if (!provider) throw registryError("Provider not found.", 404);
  if (provider.owner_user_id === null) {
    if (actor.isMasterAdmin !== true) {
      throw registryError("Only the Master Admin can add generated versions to a shared Provider catalogue.", 403);
    }
  } else if (Number(provider.owner_user_id) !== Number(actor.id)) {
    throw registryError("You cannot manage another user's personal Provider.", 403);
  }
  if (!Array.isArray(candidates) || candidates.length > 30) {
    throw registryError("Generated versions must be an array with at most 30 entries.", 400);
  }
  const normalized = candidates.map((item) => {
    const versionKey = cleanText(item?.versionKey, "Version", 160, { required: true });
    const displayName = cleanText(item?.displayName, "Name", 160, { required: true });
    const availabilityStatus = String(item?.availabilityStatus || "UNKNOWN").toUpperCase();
    const pricingType = String(item?.pricingType || "UNKNOWN").toUpperCase();
    if (!["AVAILABLE", "UNAVAILABLE", "UNKNOWN"].includes(availabilityStatus)) {
      throw registryError("Availability must be AVAILABLE, UNAVAILABLE, or UNKNOWN.", 400);
    }
    if (!["FREE", "PAID", "FREE_AND_PAID", "UNKNOWN"].includes(pricingType)) {
      throw registryError("Pricing must be FREE, PAID, FREE_AND_PAID, or UNKNOWN.", 400);
    }
    return { versionKey, displayName, availabilityStatus, pricingType };
  });
  const insert = database.prepare(`
    INSERT INTO provider_registry_versions (
      id, provider_registry_id, version_type, version_key, display_name,
      configuration_json, availability_status, running_status,
      source_verification_status, created_by
    ) VALUES (?, ?, 'MODEL', ?, ?, ?, ?, 'UNKNOWN', 'UNVERIFIED', ?)
  `);
  let added = 0;
  let skipped = 0;
  const transaction = database.transaction(() => {
    for (const item of normalized) {
      const existing = database.prepare(`
        SELECT id FROM provider_registry_versions
        WHERE provider_registry_id = ? AND version_type = 'MODEL'
          AND lower(version_key) = lower(?) AND lifecycle_status != 'DELETED'
      `).get(providerId, item.versionKey);
      if (existing) { skipped += 1; continue; }
      insert.run(
        randomUUID(), providerId, item.versionKey, item.displayName,
        JSON.stringify({ pricingType: item.pricingType }),
        item.availabilityStatus, Number(actor.id),
      );
      added += 1;
    }
  });
  transaction();
  return { providerId, added, skipped, total: normalized.length };
}
