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
  const managementKey = clean(item.management_key, 120).toLowerCase();
  const displayName = clean(item.display_name, 180);
  const definition = clean(item.definition);
  const purpose = clean(item.purpose);
  const aiInstructions = clean(item.ai_instructions, 12000);
  const humanRelevance = clean(item.human_activity_relevance, 1200);
  if (!KEY_PATTERN.test(managementKey) || displayName.length < 3 || definition.length < 40 ||
      purpose.length < 20 || aiInstructions.length < 80 || humanRelevance.length < 30) {
    fail("AI returned incomplete or invalid Human Activity Management metadata. Nothing was saved.", "AI_CLASSIFICATION_MANAGEMENT_INCOMPLETE", 502);
  }
  if (expected && (managementKey !== expected.management_key || displayName !== expected.display_name)) {
    fail(`AI changed the required management definition ${expected.management_key}. Nothing was saved.`, "AI_CLASSIFICATION_MANAGEMENT_REQUIRED_ITEM_INVALID", 502);
  }
  if (!validObject(item.scope) ||
      !Array.isArray(item.scope.in_scope) || item.scope.in_scope.length < 1 ||
      !Array.isArray(item.scope.out_of_scope) || item.scope.out_of_scope.length < 1 ||
      !Array.isArray(item.attributes) || item.attributes.length < 3 ||
      !item.attributes.every(validObject) ||
      !Array.isArray(item.relationships) || item.relationships.length < 1 ||
      !item.relationships.every(validObject) ||
      !validObject(item.generation_rules) || Object.keys(item.generation_rules).length < 1 ||
      !validObject(item.validation_rules) || Object.keys(item.validation_rules).length < 1) {
    fail(`AI generated invalid metadata for ${displayName}. Nothing was saved.`, "AI_CLASSIFICATION_MANAGEMENT_METADATA_INVALID", 502);
  }
  return {
    management_key: managementKey,
    type_key: type.type_key,
    display_name: displayName,
    definition,
    purpose,
    scope_json: item.scope,
    attributes_json: item.attributes,
    relationships_json: item.relationships,
    generation_rules_json: item.generation_rules,
    validation_rules_json: item.validation_rules,
    ai_instructions: aiInstructions,
    source: "AI",
    status: "DRAFT",
    metadata_json: { schema_version: 3, generated_by: "MAIN_AI", human_activity_relevance: humanRelevance },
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

export function createClassificationManagementService({ repository, typeRegistryRepository, mainAIService } = {}) {
  if (!repository || !typeRegistryRepository) throw new TypeError("Management and classification type registry repositories are required.");
  return Object.freeze({
    async list({ ownerUserId, typeKey, status = "ALL", search = "" } = {}) {
      const actor = Number(ownerUserId);
      if (!Number.isSafeInteger(actor) || actor < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      if (!["ALL", "DRAFT", "ACTIVE", "ARCHIVED"].includes(status)) fail("Invalid management status.", "CLASSIFICATION_MANAGEMENT_STATUS_INVALID");
      return repository.list({ typeKey, status, search: clean(search, 120) });
    },

    async generate({ ownerUserId, typeKey = null, instruction = "", responseLanguage = "auto" } = {}) {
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
        "You are a global Human Activity Management taxonomy architect. Design MANAGEMENT COLLECTION DEFINITIONS under the supplied, already-registered Classification Types.",
        "This task is ONLY to define management collections/domains. Do not generate classification types, individual record values, people, tasks, schedules, activity logs, or sample records.",
        "EVERY collection must directly classify a human-related concept, human capability, human activity, human intention, human responsibility, human interaction, human context, or the conditions/resources that people use while performing activities.",
        "The system is global: cover paid employment, self-employment, business, education, household work, caregiving, community service, volunteering, public service, creative work, and personal life. Do not assume every human activity happens inside a company.",
        "Do not create collections that are only about software systems, machines, products, abstract technical infrastructure, or business entities without a clear human-activity relationship. Tools and resources are valid only as things people use for human activities.",
        "For the four foundation Classification Types, preserve these five original Management Collections exactly whenever they are missing. Do not rename, omit, merge, or replace them:",
        JSON.stringify(CLASSIFICATION_MANAGEMENT_CATALOG),
        "Additional Classification Types are dynamic. For every supplied type without a fixed catalogue, discover the appropriate human-related management collections from its purpose and definition. Generate only collections that genuinely belong under that type. Do not force the same five collections onto every type.",
        "For every supplied type, generate at least one new collection if it has no existing collection; for a broad type, generate a small complete set (normally 2-6). Avoid creating duplicates of the existing_management_keys supplied for each type.",
        "Every management_key must be globally unique, lowercase snake_case, and for additional/dynamic types must be prefixed with the type_key plus underscore. For the original 20 fixed collections, preserve their existing keys exactly.",
        "Do not reuse a collection under unrelated Classification Types. Do not create synonymous, overlapping, excessively narrow, profession-specific, or technology-vendor-specific collections.",
        "Return ONLY valid JSON in this shape: {\"managements\":[{\"type_key\":\"...\",\"management_key\":\"...\",\"display_name\":\"... Management\",\"definition\":\"...\",\"purpose\":\"...\",\"human_activity_relevance\":\"Explain the direct relationship to human activity\",\"scope\":{\"in_scope\":[\"...\"],\"out_of_scope\":[\"...\"]},\"attributes\":[{\"key\":\"...\",\"label\":\"...\",\"description\":\"...\",\"data_type\":\"...\",\"required\":false}],\"relationships\":[{\"target_management_key\":\"...\",\"relationship\":\"...\",\"description\":\"...\"}],\"generation_rules\":{\"...\":\"...\"},\"validation_rules\":{\"...\":\"...\"},\"ai_instructions\":\"Detailed instructions for generating high-quality human-related records later\"}]}",
        "Each definition must include: precise definition and purpose; clear in-scope/out-of-scope boundaries; at least 3 meaningful attributes; at least 1 relevant relationship (use another collection key when known, otherwise explain a valid relationship to human activity); generation rules; duplicate and quality validation rules; and detailed dedicated AI instructions for later record generation.",
        "Do not generate actual attribute values. Attributes describe the schema of future human-related records.",
        "Registered Classification Types and their existing collections:",
        JSON.stringify(requestedTypes),
        expectedRequired.length ? "The following original collections are mandatory in this response because they do not yet exist: " + JSON.stringify(expectedRequired) : "All original fixed collections for the selected types already exist; do not recreate them. Focus on missing, useful additional collections only.",
        instruction ? `Additional direction from the administrator: ${clean(instruction, 2000)}` : "",
        `Language for explanatory metadata: ${responseLanguage}.`,
      ].filter(Boolean).join("\n");

      const response = await mainAIService.generate({ message: prompt, responseLanguage, maxOutputTokens: 18000, thinkingLevel: "medium", mode: "main" });
      const parsed = parseJSON(response);
      const generated = parsed?.managements;
      if (!Array.isArray(generated) || generated.length < expectedRequired.length || generated.length > 100) {
        fail("Main AI returned an invalid Management Collection list. Nothing was saved.", "AI_INVALID_CLASSIFICATION_MANAGEMENTS", 502);
      }

      const typeByKey = new Map(types.map((type) => [type.type_key, type]));
      const requiredByKey = new Map(expectedRequired.map((item) => [item.management_key, item]));
      const seenKeys = new Set();
      const seenNames = new Set();
      const normalized = generated.map((item) => {
        const key = clean(item?.type_key, 120).toLowerCase();
        const type = typeByKey.get(key);
        if (!type) fail("AI returned a Management Collection for an unknown Classification Type. Nothing was saved.", "AI_CLASSIFICATION_MANAGEMENT_UNKNOWN_TYPE", 502);
        const managementKey = clean(item?.management_key, 120).toLowerCase();
        const expected = requiredByKey.get(managementKey) || null;
        if (!expected && !managementKey.startsWith(`${key}_`)) {
          fail("Dynamic Management Collection keys must be prefixed by their Classification Type key. Nothing was saved.", "AI_CLASSIFICATION_MANAGEMENT_KEY_INVALID", 502);
        }
        if (seenKeys.has(managementKey)) fail("AI returned duplicate Management Collection keys. Nothing was saved.", "AI_CLASSIFICATION_MANAGEMENT_DUPLICATE", 502);
        const normalizedName = clean(item?.display_name, 180).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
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
      const saved = normalized.length ? await repository.createMany(normalized) : [];
      return { typeCount: types.length, generatedCount: generated.length, savedCount: saved.length, skippedExistingCount: existingKeys.size, status: "DRAFT", managements: saved };
    },

    async setStatus({ ownerUserId, managementKey, status } = {}) {
      const actor = Number(ownerUserId);
      if (!Number.isSafeInteger(actor) || actor < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      if (!["ACTIVE", "ARCHIVED"].includes(status)) fail("Status must be ACTIVE or ARCHIVED.", "CLASSIFICATION_MANAGEMENT_STATUS_INVALID");
      const updated = await repository.updateStatus(managementKey, status, actor);
      if (!updated) fail("Management definition was not found.", "CLASSIFICATION_MANAGEMENT_NOT_FOUND", 404);
      return updated;
    },
  });
}
