import { validateClassificationInput } from "../domain/classificationPolicy.js";
const DIMENSION_KEY = /^[A-Z][A-Z0-9_]{1,79}$/;
const TYPE_KEY = /^[a-z][a-z0-9_]{1,79}$/;
const STATUSES = new Set(["DRAFT", "ACTIVE", "ARCHIVED"]);
const LEGACY_TYPE_KEYS = new Set(["professions", "roles", "designations", "skills", "expertise", "categories", "responsibilities", "departments", "businesses", "industries", "requirements", "goals", "objectives", "projects", "clients", "processes", "workflows", "locations", "resources", "tools"]);

function fail(message, code, statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}
function normalizeKey(value) {
  return String(value || "").trim().toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function cleanText(value, max = 4000) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function normalizeType(input = {}) {
  const displayName = cleanText(input.display_name ?? input.displayName, 150);
  const typeKey = normalizeKey(input.type_key ?? input.typeKey ?? displayName);
  const dimensionName = cleanText(input.dimension_name ?? input.dimensionName, 120);
  const dimensionKey = cleanText(input.dimension_key ?? input.dimensionKey ?? normalizeKey(dimensionName).toUpperCase(), 80).toUpperCase();
  if (displayName.length < 2 || !TYPE_KEY.test(typeKey)) fail("A valid type name and code are required.", "CLASSIFICATION_TYPE_INVALID");
  if (dimensionName.length < 2 || !DIMENSION_KEY.test(dimensionKey)) fail("A valid dimension name and code are required.", "CLASSIFICATION_DIMENSION_INVALID");
  const status = String(input.status || "DRAFT").toUpperCase();
  if (!STATUSES.has(status)) fail("Status must be DRAFT, ACTIVE or ARCHIVED.", "CLASSIFICATION_TYPE_STATUS_INVALID");
  return {
    type_key: typeKey, display_name: displayName,
    description: cleanText(input.description), dimension_key: dimensionKey, dimension_name: dimensionName,
    purpose: cleanText(input.purpose), parent_type_key: cleanText(input.parent_type_key ?? input.parentTypeKey, 80) || null,
    value_model: cleanText(input.value_model ?? input.valueModel, 40).toUpperCase() || "ENTITY",
    supports_hierarchy: input.supports_hierarchy === true || input.supportsHierarchy === true,
    supports_relationships: input.supports_relationships !== false && input.supportsRelationships !== false,
    status,
  };
}
function requireActor(ownerUserId) {
  const id = Number(ownerUserId);
  if (!Number.isSafeInteger(id) || id < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
  return id;
}
function extractAIText(response) {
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

function extractJSONCandidate(text) {
  let cleaned = text.replace(/\uFEFF/g, "").trim();
  if (cleaned.startsWith("```")) cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try { return JSON.parse(cleaned); } catch { /* Recover JSON wrapped in explanatory text. */ }
  const starts = [cleaned.indexOf("{"), cleaned.indexOf("[")].filter((index) => index >= 0).sort((a, b) => a - b);
  for (const start of starts) {
    const opening = cleaned[start]; const closing = opening === "{" ? "}" : "]";
    let depth = 0; let inString = false; let escaped = false;
    for (let index = start; index < cleaned.length; index += 1) {
      const char = cleaned[index];
      if (inString) { if (escaped) escaped = false; else if (char === "\\") escaped = true; else if (char.charCodeAt(0) === 34) inString = false; continue; }
      if (char.charCodeAt(0) === 34) { inString = true; continue; }
      if (char === opening) depth += 1;
      if (char === closing && --depth === 0) { try { return JSON.parse(cleaned.slice(start, index + 1)); } catch { break; } }
    }
  }
  return null;
}

function parseGeneratedTypes(response) {
  const raw = extractAIText(response);
  if (!raw) fail("Main AI returned an empty response. Please try again.", "AI_EMPTY_CLASSIFICATION_TYPES", 502);
  const parsed = extractJSONCandidate(raw);
  const types = Array.isArray(parsed) ? parsed : parsed?.types ?? parsed?.classification_types ?? parsed?.classificationTypes;
  if (!Array.isArray(types) || types.length === 0 || types.length > 40) fail("Main AI response could not be read as a type list. Please try again.", "AI_INVALID_CLASSIFICATION_JSON", 502);
  return types;
}

export function createClassificationTypeRegistryService({ repository, mainAIService, legacyService = null } = {}) {
  if (!repository) throw new TypeError("Classification type registry repository is required.");
  return Object.freeze({
    async list({ ownerUserId, page = 1, limit = 50, search = "", status = "ALL", dimension } = {}) {
      requireActor(ownerUserId);
      const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
      if (!["DRAFT", "ACTIVE", "ARCHIVED", "ALL"].includes(status)) fail("Invalid registry status.", "CLASSIFICATION_TYPE_STATUS_INVALID");
      return repository.list({ search: cleanText(search, 120), status, dimension: cleanText(dimension, 80).toUpperCase() || undefined, limit: safeLimit, offset: (safePage - 1) * safeLimit });
    },
    async create({ ownerUserId, input = {} } = {}) {
      const actor = requireActor(ownerUserId);
      const value = normalizeType(input);
      if (await repository.findByKey(value.type_key)) fail("A classification type with this code already exists.", "CLASSIFICATION_TYPE_DUPLICATE", 409);
      return repository.create({ ...value, visibility_scope: "SYSTEM", owner_user_id: null, workspace_id: null, source: "MANUAL", metadata_json: input.metadata_json && typeof input.metadata_json === "object" ? input.metadata_json : {}, created_by: actor, updated_by: actor, created_at: new Date(), updated_at: new Date(), archived_at: null });
    },
    async update({ ownerUserId, id, input = {} } = {}) {
      const actor = requireActor(ownerUserId);
      const row = await repository.findById(id);
      if (!row) fail("Classification type was not found.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      const current = row.get ? row.get({ plain: true }) : row;
      const value = normalizeType({ ...current, ...input });
      if (value.type_key !== current.type_key) fail("Classification type code is immutable after creation.", "CLASSIFICATION_TYPE_KEY_IMMUTABLE");
      if (await repository.findByKey(value.type_key, id)) fail("A classification type with this code already exists.", "CLASSIFICATION_TYPE_DUPLICATE", 409);
      return repository.update(row, { ...value, updated_by: actor, archived_at: value.status === "ARCHIVED" ? new Date() : null });
    },
    async archive({ ownerUserId, id } = {}) {
      const actor = requireActor(ownerUserId);
      const row = await repository.findById(id);
      if (!row) fail("Classification type was not found.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      const current = row.get ? row.get({ plain: true }) : row;
      if (current.status === "ARCHIVED") return current;
      return repository.update(row, { status: "ARCHIVED", archived_at: new Date(), updated_by: actor, updated_at: new Date() });
    },
    async listValues({ ownerUserId, typeKey, page = 1, limit = 50, search = "", status = "ACTIVE" } = {}) {
      const actor = requireActor(ownerUserId);
      const key = normalizeKey(typeKey);
      const type = await repository.findByKey(key);
      if (!type || type.status !== "ACTIVE") fail("Active classification type was not found.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
      if (!["ACTIVE", "ARCHIVED", "ALL"].includes(status)) fail("Invalid record status.", "CLASSIFICATION_VALUE_STATUS_INVALID");
      return repository.listValues({ typeKey: key, ownerUserId: actor, search: cleanText(search, 120), status, limit: safeLimit, offset: (safePage - 1) * safeLimit });
    },
    async createValue({ ownerUserId, typeKey, input = {} } = {}) {
      const actor = requireActor(ownerUserId);
      const key = normalizeKey(typeKey);
      const type = await repository.findByKey(key);
      if (!type || type.status !== "ACTIVE") fail("Active classification type was not found.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      const validation = validateClassificationInput(input);
      if (!validation.valid) fail(validation.message, validation.code);
      if (validation.value.parent_id && !await repository.findParentValue({ typeKey: key, id: validation.value.parent_id, ownerUserId: actor })) fail("Parent record is not available in this classification type.", "CLASSIFICATION_PARENT_NOT_FOUND", 404);
      return repository.createValue({ typeKey: key, values: { ...validation.value, visibility_scope: "PERSONAL", owner_user_id: actor, workspace_id: null, source: "MANUAL", created_by: actor, updated_by: actor, status: "ACTIVE", attributes_json: {} } });
    },
    async updateValue({ ownerUserId, typeKey, id, input = {} } = {}) {
      const actor = requireActor(ownerUserId);
      const key = normalizeKey(typeKey);
      const row = await repository.findValue({ typeKey: key, id, ownerUserId: actor });
      if (!row || row.visibility_scope === "SYSTEM") fail("Only your personal records can be updated.", "CLASSIFICATION_NOT_EDITABLE", 404);
      const validation = validateClassificationInput(input, { partial: true });
      if (!validation.valid) fail(validation.message, validation.code);
      const values = { ...validation.value, updated_by: actor };
      if (values.parent_id !== undefined && values.parent_id !== null) {
        if (String(values.parent_id) === String(id)) fail("A record cannot be its own parent.", "CLASSIFICATION_PARENT_CYCLE");
        if (!await repository.findParentValue({ typeKey: key, id: values.parent_id, ownerUserId: actor })) fail("Parent record is not available in this classification type.", "CLASSIFICATION_PARENT_NOT_FOUND", 404);
      }
      return repository.updateValue({ row, values });
    },
    async archiveValue({ ownerUserId, typeKey, id } = {}) {
      const actor = requireActor(ownerUserId);
      const key = normalizeKey(typeKey);
      const row = await repository.findValue({ typeKey: key, id, ownerUserId: actor });
      if (!row || row.visibility_scope === "SYSTEM") fail("Only your personal records can be archived.", "CLASSIFICATION_NOT_ARCHIVABLE", 404);
      return repository.updateValue({ row, values: { status: "ARCHIVED", updated_by: actor } });
    },
    async generateValues({ ownerUserId, typeKey, instruction = "", count = 15, responseLanguage = "auto" } = {}) {
      const actor = requireActor(ownerUserId);
      if (!mainAIService || typeof mainAIService.generate !== "function") fail("Main AI is not available.", "AI_CLASSIFICATION_GENERATION_UNAVAILABLE", 503);
      const key = normalizeKey(typeKey);
      const type = await repository.findByKey(key);
      if (!type || type.status !== "ACTIVE") fail("Activate this classification type before generating its data.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      const safeCount = Math.min(50, Math.max(1, Number.parseInt(count, 10) || 15));
      const prompt = [
        "Generate useful, realistic records for the selected Human Activity Management classification type.",
        `Classification type: ${type.display_name} ( ${key} ).`,
        `Purpose: ${cleanText(type.purpose || type.description || "Classify reusable values under this type.", 500)}`,
        "Return ONLY valid JSON in this exact shape: {\"records\":[{\"name\":\"...\",\"code\":\"optional short code\",\"description\":\"...\"}]}",
        `Generate exactly ${safeCount} distinct, non-duplicate records.`,
        "Names must be concise, reusable classification values, not tasks, explanations, or other classification types. Keep descriptions brief.",
        instruction ? `Additional direction: ${cleanText(instruction, 1200)}` : "",
      ].filter(Boolean).join("\n");
      let response = await mainAIService.generate({ message: prompt, responseLanguage, maxOutputTokens: Math.min(6000, safeCount * 180), thinkingLevel: "low", mode: "main" });
      let parsed = extractJSONCandidate(extractAIText(response));
      let records = Array.isArray(parsed) ? parsed : parsed?.records ?? parsed?.values ?? parsed?.items;
      if (!Array.isArray(records) || !records.length) {
        response = await mainAIService.generate({ message: `Repair this into ONLY valid JSON with shape {"records":[{"name":"...","code":"...","description":"..."}]}. Return no markdown or explanation.\\n\\n${extractAIText(response).slice(0, 10000)}`, responseLanguage, maxOutputTokens: Math.min(6000, safeCount * 180), thinkingLevel: "low", mode: "main" });
        parsed = extractJSONCandidate(extractAIText(response));
        records = Array.isArray(parsed) ? parsed : parsed?.records ?? parsed?.values ?? parsed?.items;
      }
      if (!Array.isArray(records) || !records.length || records.length > 100) fail("Main AI response could not be read as a record list. No records were saved.", "AI_INVALID_CLASSIFICATION_RECORDS", 502);
      const legacy = LEGACY_TYPE_KEYS.has(key);
      if (legacy && (!legacyService || typeof legacyService.createGenerated !== "function")) fail("Legacy classification data generation is not configured.", "AI_CLASSIFICATION_GENERATION_UNAVAILABLE", 503);
      const existing = legacy
        ? await legacyService.list({ type: key, ownerUserId: actor, page: 1, limit: 100, search: "", status: "ALL" })
        : await repository.listValues({ typeKey: key, ownerUserId: actor, search: "", status: "ALL", limit: 1000, offset: 0 });
      const known = new Set((existing.rows || []).map((row) => String(row.name || "").trim().toLowerCase()));
      const saved = []; const skipped = [];
      for (const candidate of records.slice(0, safeCount)) {
        const input = { name: cleanText(candidate?.name, 150), code: cleanText(candidate?.code, 80) || null, description: cleanText(candidate?.description, 1000) };
        const validation = validateClassificationInput(input);
        if (!validation.valid || known.has(input.name.toLowerCase())) { skipped.push({ name: input.name, reason: validation.valid ? "DUPLICATE" : validation.code }); continue; }
        const row = legacy
          ? await legacyService.createGenerated({ type: key, input, ownerUserId: actor })
          : await repository.createValue({ typeKey: key, values: { ...validation.value, visibility_scope: "PERSONAL", owner_user_id: actor, workspace_id: null, source: "AI", created_by: actor, updated_by: actor, status: "ACTIVE", attributes_json: {} } });
        known.add(input.name.toLowerCase()); saved.push(row);
      }
      return { typeKey: key, generatedCount: records.length, savedCount: saved.length, skippedCount: skipped.length, records: saved, skipped };
    },
    async generate({ ownerUserId, instruction = "", dimensions = [], count = 20, responseLanguage = "auto" } = {}) {
      const actor = requireActor(ownerUserId);
      if (!mainAIService || typeof mainAIService.generate !== "function") fail("Main AI is not available.", "AI_CLASSIFICATION_GENERATION_UNAVAILABLE", 503);
      const prompt = [
        "You are defining the FOUR top-level Classification Types for a Human Activity Management system.",
        "Generate exactly these four Classification Types, once each, in the exact order shown:",
        "1. Human Identity Classification (type_key: human_identity_classification, dimension_name: Human Identity, dimension_key: HUMAN_IDENTITY)",
        "2. Work Classification (type_key: work_classification, dimension_name: Work, dimension_key: WORK)",
        "3. Purpose & Requirement Classification (type_key: purpose_requirement_classification, dimension_name: Purpose & Requirement, dimension_key: PURPOSE_REQUIREMENT)",
        "4. Execution Classification (type_key: execution_classification, dimension_name: Execution, dimension_key: EXECUTION)",
        "Do not invent, rename, omit, merge, split, or add any other Classification Type. These four are the only top-level types required.",
        'Return ONLY valid JSON in this exact shape: {"types":[{"display_name":"...","type_key":"...","description":"...","dimension_name":"...","dimension_key":"...","purpose":"...","parent_type_key":null,"value_model":"ENTITY","supports_hierarchy":false,"supports_relationships":true}]}',
        "Each item must be a complete definition of its corresponding top-level type. Keep descriptions and purposes clear, meaningful, and specific.",
        "Use the exact type_key, dimension_name, and dimension_key values specified above. parent_type_key must be null for all four because these are top-level types.",
        "Do not output Management Records such as Profession, Role, Designation, Skill, Expertise, Category, Responsibility, Department, Business, Industry, Requirement, Goal, Objective, Project, Client, Process, Workflow, Location, Resource, or Tool. Those belong to a later Classification Management stage, not this generation.",
        "Do not output attributes, metrics, schedules, task context fields, relationships, task records, examples, or additional classification types.",
        "Do not include markdown fences, comments, or explanatory text outside the JSON object.",
        instruction ? `Additional direction may refine descriptions only; it must not change the four required types: ${cleanText(instruction, 1500)}` : "",
      ].filter(Boolean).join("\n");
      let aiResponse = await mainAIService.generate({ message: prompt, responseLanguage, maxOutputTokens: 4000, thinkingLevel: "low", mode: "main" });
      let generated;
      try { generated = parseGeneratedTypes(aiResponse); }
      catch (firstError) {
        if (firstError.code !== "AI_INVALID_CLASSIFICATION_JSON") throw firstError;
        const repairMessage = [
          "Your previous response was not valid JSON. Repair it and return ONLY valid JSON containing exactly the four required Classification Types.",
          'Required shape: {"types":[{"display_name":"Human Identity Classification","type_key":"human_identity_classification","description":"...","dimension_name":"Human Identity","dimension_key":"HUMAN_IDENTITY","purpose":"...","parent_type_key":null,"value_model":"ENTITY","supports_hierarchy":true,"supports_relationships":true},{"display_name":"Work Classification","type_key":"work_classification","description":"...","dimension_name":"Work","dimension_key":"WORK","purpose":"...","parent_type_key":null,"value_model":"ENTITY","supports_hierarchy":true,"supports_relationships":true},{"display_name":"Purpose & Requirement Classification","type_key":"purpose_requirement_classification","description":"...","dimension_name":"Purpose & Requirement","dimension_key":"PURPOSE_REQUIREMENT","purpose":"...","parent_type_key":null,"value_model":"ENTITY","supports_hierarchy":true,"supports_relationships":true},{"display_name":"Execution Classification","type_key":"execution_classification","description":"...","dimension_name":"Execution","dimension_key":"EXECUTION","purpose":"...","parent_type_key":null,"value_model":"ENTITY","supports_hierarchy":true,"supports_relationships":true}]}',
          "Do not add, remove, rename, or reorder the four required types. Do not include Management Records or any other types. Do not add markdown, comments, or explanation.",
          "Previous response to repair:",
          extractAIText(aiResponse).slice(0, 12000),
        ].join("\n\n");
        aiResponse = await mainAIService.generate({ message: repairMessage, responseLanguage, maxOutputTokens: 4000, thinkingLevel: "low", mode: "main" });
        generated = parseGeneratedTypes(aiResponse);
      }
      const saved = [];
      const skipped = [];
      for (const candidate of generated) {
        try {
          const value = normalizeType({ ...candidate, status: "DRAFT" });
          if (await repository.findByKey(value.type_key)) { skipped.push({ type_key: value.type_key, reason: "ALREADY_EXISTS" }); continue; }
          const row = await repository.create({ ...value, visibility_scope: "SYSTEM", owner_user_id: null, workspace_id: null, source: "AI", metadata_json: { generatedBy: "MAIN_AI" }, created_by: actor, updated_by: actor, created_at: new Date(), updated_at: new Date(), archived_at: null });
          saved.push(row);
        } catch (error) {
          skipped.push({ type_key: normalizeKey(candidate?.type_key || candidate?.display_name), reason: error.code || "INVALID_GENERATED_TYPE" });
        }
      }
      return { generatedCount: generated.length, savedCount: saved.length, skippedCount: skipped.length, types: saved, skipped };
    },
  });
}
