import { CLASSIFICATION_MANAGEMENT_CATALOG } from "../domain/classificationManagementCatalog.js";

const KEY_PATTERN = /^[a-z][a-z0-9_]{1,119}$/;

function fail(message, code, statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}
function extractText(response) {
  if (typeof response === "string") return response.trim();
  for (const value of [response?.reply, response?.text, response?.content, response?.output_text]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  if (Array.isArray(response?.content)) {
    const text = response.content.filter((item) => item?.type === "text" && typeof item.text === "string").map((item) => item.text).join("\n").trim();
    if (text) return text;
  }
  return "";
}
function parseJSON(response) {
  const raw = extractText(response).replace(/^\uFEFF/, "").trim()
    .replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try { return JSON.parse(raw); } catch { return null; }
}
function validObject(value) { return value !== null && typeof value === "object" && !Array.isArray(value); }
function clean(value, max = 5000) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

function normalizeGeneratedManagement(item, type, actorId, expected = null) {
  const displayName = clean(item.management_name, 180);
  const description = clean(item.management_description, 4000);
  const managementKey = expected?.management_key || `${type.type_key}_${displayName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`.slice(0, 120);
  if (!KEY_PATTERN.test(managementKey) || displayName.length < 3 || description.length < 20) {
    fail("AI must return a valid Management Name and Management Description. Nothing was saved.", "AI_CLASSIFICATION_MANAGEMENT_INCOMPLETE", 502);
  }
  if (expected && displayName !== expected.display_name) {
    fail(`AI changed the required Management Name ${expected.display_name}. Nothing was saved.`, "AI_CLASSIFICATION_MANAGEMENT_REQUIRED_ITEM_INVALID", 502);
  }
  return {
    management_key: managementKey,
    type_key: type.type_key,
    display_name: displayName,
    definition: description,
    purpose: description,
    scope_json: {},
    attributes_json: [],
    relationships_json: [],
    generation_rules_json: {},
    validation_rules_json: {},
    ai_instructions: "",
    source: "AI",
    status: "DRAFT",
    metadata_json: { schema_version: 4, generated_by: "MAIN_AI" },
    created_by: actorId,
    updated_by: actorId,
    created_at: new Date(),
    updated_at: new Date(),
    archived_at: null,
  };
}

function requiredForType(typeKey) {
  return CLASSIFICATION_MANAGEMENT_CATALOG.filter((item) => item.type_key === typeKey);
}

export function createClassificationManagementService({ repository, typeRegistryRepository, mainAIService, activityService = null } = {}) {
  if (!repository || !typeRegistryRepository) throw new TypeError("Management and classification type registry repositories are required.");
  return Object.freeze({
    async list({ ownerUserId, typeKey, status = "ALL", search = "" } = {}) {
      const actor = Number(ownerUserId);
      if (!Number.isSafeInteger(actor) || actor < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      if (!["ALL", "DRAFT", "ACTIVE", "ARCHIVED"].includes(status)) fail("Invalid management status.", "CLASSIFICATION_MANAGEMENT_STATUS_INVALID");
      return repository.list({ typeKey, status, search: clean(search, 120) });
    },

    async getSummary({ ownerUserId } = {}) {
      const actor = Number(ownerUserId);
      if (!Number.isSafeInteger(actor) || actor < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      const [managementRows, typeResult] = await Promise.all([
        repository.list({ status: "ALL" }),
        typeRegistryRepository.list({ status: "ALL", limit: 1000, offset: 0 }),
      ]);
      const types = Array.isArray(typeResult) ? typeResult : (typeResult?.rows || []);
      const summary = types.map((type) => {
        const typeKey = type.type_key;
        const rows = managementRows.filter((row) => row.type_key === typeKey);
        const required = requiredForType(typeKey);
        const existingKeys = new Set(rows.map((row) => row.management_key));
        const targetCount = required.length ? required.length : null;
        const remainingCount = targetCount === null
          ? null
          : required.filter((item) => !existingKeys.has(item.management_key)).length;
        return {
          type_key: typeKey,
          classification_type_name: type.display_name,
          classification_type_status: type.status,
          target_count: targetCount,
          created_count: rows.length,
          remaining_count: remainingCount,
          draft_count: rows.filter((row) => row.status === "DRAFT").length,
          active_count: rows.filter((row) => row.status === "ACTIVE").length,
          inactive_count: rows.filter((row) => row.status === "ARCHIVED").length,
        };
      });
      return {
        totals: {
          classification_types: types.length,
          management_collections: managementRows.length,
          draft: managementRows.filter((row) => row.status === "DRAFT").length,
          active: managementRows.filter((row) => row.status === "ACTIVE").length,
          inactive: managementRows.filter((row) => row.status === "ARCHIVED").length,
        },
        by_type: summary,
      };
    },

    async generate({ ownerUserId, typeKey = null, instruction = "", responseLanguage = "auto", onProgress = null } = {}) {
      const reportProgress = async (progress, stage) => { try { await onProgress?.({ progress, stage }); } catch { /* progress reporting must not interrupt generation */ } };
      await reportProgress(5, "Preparing Management Collections");
      const actor = Number(ownerUserId);
      if (!Number.isSafeInteger(actor) || actor < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      if (!mainAIService || typeof mainAIService.generate !== "function") fail("Main AI is not available.", "AI_CLASSIFICATION_GENERATION_UNAVAILABLE", 503);

      let types;
      if (typeKey) {
        const type = await typeRegistryRepository.findByKey(clean(typeKey, 120).toLowerCase());
        if (!type || type.status !== "ACTIVE") fail("Select an active Classification Type before generating its Management Collections.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
        types = [type.get ? type.get({ plain: true }) : type];
      } else {
        const result = await typeRegistryRepository.list({ status: "ACTIVE", limit: 100, offset: 0 });
        types = result.rows || [];
      }
      if (!types.length) fail("No active Classification Types are available for Management Collection generation.", "CLASSIFICATION_TYPES_NOT_FOUND", 409);

      await reportProgress(15, "Checking existing Management Collections");
      const existingRows = await repository.list({ status: "ALL" });
      const existingKeys = new Set(existingRows.map((row) => row.management_key));
      const requestedTypes = types.map((type) => ({
        type_key: type.type_key,
        display_name: type.display_name,
        description: type.description || "",
        purpose: type.purpose || "",
        required_managements: requiredForType(type.type_key)
          .filter((item) => !existingKeys.has(item.management_key)),
        existing_management_keys: existingRows.filter((row) => row.type_key === type.type_key).map((row) => row.management_key),
      }));
      const expectedRequired = requestedTypes.flatMap((type) => type.required_managements);
      const prompt = [
        "You design names and short descriptions for Management Collections in a global Human Activity Management system.",
        "For each supplied Classification Type, identify the Management Collections that belong under it.",
        "Every Management Collection must be directly relevant to people, human identity, capabilities, work, responsibilities, intentions, activities, interactions, or the context in which people perform activities.",
        `Return ONLY valid JSON in exactly this shape: {"managements":[{"type_key":"registered_type_key","management_name":"Clear concise name","management_description":"Clear description of what this management collection organizes and why it belongs to this Classification Type."}]}` ,
        "Only return these three fields per collection: type_key, management_name, management_description. Do not return management_key, purpose, scope, attributes, relationships, rules, AI instructions, metadata, or actual records.",
        "For the original four foundation Classification Types, preserve the existing 20 Management Collection names exactly as specified in this catalogue. Generate a useful description for each missing collection:",
        JSON.stringify(CLASSIFICATION_MANAGEMENT_CATALOG.map(({ type_key, management_key, display_name }) => ({ type_key, management_key, management_name: display_name }))),
        "For other registered Classification Types, create only suitable, non-overlapping Management Collections. Do not force the foundation collection names onto unrelated types. Usually suggest 2-5 collections for a broad type and fewer for a narrow type.",
        "Avoid duplicate or synonymous names within a Classification Type and avoid software/system-only domains unless they clearly describe something people use in human activities.",
        "Registered Classification Types and existing collection names:",
        JSON.stringify(requestedTypes.map(({ type_key, display_name, description, purpose, existing_management_keys }) => ({ type_key, display_name, description, purpose, existing_management_keys }))),
        expectedRequired.length ? "Mandatory original collections still missing: " + JSON.stringify(expectedRequired.map(({ type_key, management_key, display_name }) => ({ type_key, management_key, management_name: display_name }))) : "All required original foundation collection names already exist. Do not recreate them; add only useful missing collections for the selected types.",
        instruction ? `Additional administrator direction: ${clean(instruction, 2000)}` : "",
        `Write descriptions in language: ${responseLanguage}.`,
      ].filter(Boolean).join("\n");

      await reportProgress(22, "Preparing Management Collection prompt");
      if (activityService?.record) await activityService.record({ actorUserId: actor, actorType: "AI", module: "CLASSIFICATION", action: "classification.management.generation_started", entityType: "classification_management_generation", outcome: "STARTED", details: { typeKey: typeKey || null, typeCount: types.length } });
      let response;
      try {
        response = await mainAIService.generate({ message: prompt, responseLanguage, maxOutputTokens: 4000, thinkingLevel: "medium", mode: "main", onProgress: (update) => reportProgress(22 + Math.round((Number(update?.progress) || 0) * 0.5), update?.stage || "Generating Management Collections") });
      } catch (error) {
        if (activityService?.record) await activityService.record({ actorUserId: actor, actorType: "AI", module: "CLASSIFICATION", action: "classification.management.generation_failed", entityType: "classification_management_generation", outcome: "FAILURE", details: { typeKey: typeKey || null, code: error?.code || "AI_CLASSIFICATION_GENERATION_FAILED" } });
        throw error;
      }
      const parsed = parseJSON(response);
      const generated = parsed?.managements;
      if (!Array.isArray(generated) || generated.length < expectedRequired.length || generated.length > 100) {
        fail("Main AI returned an invalid Management Collection list. Nothing was saved.", "AI_INVALID_CLASSIFICATION_MANAGEMENTS", 502);
      }

      await reportProgress(88, "Validating generated collections and duplicates");
      const typeByKey = new Map(types.map((type) => [type.type_key, type]));
      const requiredByKey = new Map(expectedRequired.map((item) => [item.management_key, item]));
      const seenKeys = new Set();
      const seenNames = new Set();
      const normalized = generated.map((item) => {
        const key = clean(item?.type_key, 120).toLowerCase();
        const type = typeByKey.get(key);
        if (!type) fail("AI returned a Management Collection for an unknown Classification Type. Nothing was saved.", "AI_CLASSIFICATION_MANAGEMENT_UNKNOWN_TYPE", 502);
        const normalizedName = clean(item?.management_name, 180).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
        const expected = expectedRequired.find((entry) => entry.type_key === key && entry.display_name.toLowerCase() === normalizedName) || null;
        const managementKey = expected?.management_key || `${key}_${normalizedName.replace(/ /g, "_")}`.slice(0, 120);
        if (seenKeys.has(managementKey)) fail("AI returned duplicate Management Collection names. Nothing was saved.", "AI_CLASSIFICATION_MANAGEMENT_DUPLICATE", 502);
        if (seenNames.has(`${key}:${normalizedName}`)) fail("AI returned duplicate Management Collection names. Nothing was saved.", "AI_CLASSIFICATION_MANAGEMENT_DUPLICATE", 502);
        seenKeys.add(managementKey);
        seenNames.add(`${key}:${normalizedName}`);
        return normalizeGeneratedManagement(item, type, actor, expected);
      });

      for (const required of expectedRequired) {
        if (!seenKeys.has(required.management_key)) fail(`AI omitted required collection ${required.display_name}. Nothing was saved.`, "AI_CLASSIFICATION_MANAGEMENT_MISSING", 502);
      }
      for (const type of types) {
        const hasExisting = existingRows.some((row) => row.type_key === type.type_key);
        const hasNew = normalized.some((row) => row.type_key === type.type_key);
        if (!hasExisting && !hasNew) fail(`AI did not generate a Management Collection for ${type.display_name}. Nothing was saved.`, "AI_CLASSIFICATION_MANAGEMENT_MISSING", 502);
      }

      const duplicates = normalized.filter((item) => existingKeys.has(item.management_key)).map((item) => item.management_key);
      if (duplicates.length) fail(`Management Collections already exist: ${duplicates.join(", ")}. No rows were saved.`, "CLASSIFICATION_MANAGEMENT_ALREADY_EXISTS", 409);
      await reportProgress(95, "Saving Management Collections");
      const saved = normalized.length ? await repository.createMany(normalized) : [];
      if (activityService?.record && saved.length) await activityService.record({ actorUserId: actor, actorType: "AI", module: "CLASSIFICATION", action: "classification.management.generated", entityType: "classification_management", outcome: "SUCCESS", details: { typeKey: typeKey || null, generatedCount: generated.length, savedCount: saved.length } });
      await reportProgress(98, "Finalizing Management Collections");
      return { typeCount: types.length, generatedCount: generated.length, savedCount: saved.length, status: "DRAFT", managements: saved };
    },

    async setStatus({ ownerUserId, managementKey, status } = {}) {
      const actor = Number(ownerUserId);
      if (!Number.isSafeInteger(actor) || actor < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      if (!["ACTIVE", "ARCHIVED"].includes(status)) fail("Status must be ACTIVE or ARCHIVED.", "CLASSIFICATION_MANAGEMENT_STATUS_INVALID");
      const updated = await repository.updateStatus(managementKey, status, actor);
      if (!updated) fail("Management definition was not found.", "CLASSIFICATION_MANAGEMENT_NOT_FOUND", 404);
      if (activityService?.record) await activityService.record({ actorUserId: actor, actorType: "USER", module: "CLASSIFICATION", action: status === "ACTIVE" ? "classification.management.activated" : "classification.management.archived", entityType: "classification_management", entityId: managementKey, outcome: "SUCCESS", details: { status } });
      return updated;
    },
  });
}
