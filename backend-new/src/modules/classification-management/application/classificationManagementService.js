import { CLASSIFICATION_MANAGEMENT_CATALOG } from "../domain/classificationManagementCatalog.js";

function fail(message, code, statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}

function extractText(response) {
  if (typeof response === "string") return response.trim();
  for (const value of [response?.reply, response?.text, response?.content, response?.output_text]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function parseJSON(response) {
  const raw = extractText(response).replace(/^\uFEFF/, "").trim()
    .replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "");
  try { return JSON.parse(raw); } catch { return null; }
}

function validObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeGeneratedManagement(item, expected, actorId) {
  const text = (value, max = 5000) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const definition = text(item.definition);
  const purpose = text(item.purpose);
  const aiInstructions = text(item.ai_instructions, 12000);
  if (definition.length < 40 || purpose.length < 20 || aiInstructions.length < 80) {
    fail(`AI generated incomplete details for ${expected.display_name}.`, "AI_CLASSIFICATION_MANAGEMENT_INCOMPLETE", 502);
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
    fail(`AI generated invalid metadata for ${expected.display_name}.`, "AI_CLASSIFICATION_MANAGEMENT_METADATA_INVALID", 502);
  }
  return {
    ...expected,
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
    metadata_json: { schema_version: 2, generated_by: "MAIN_AI" },
    created_by: actorId,
    updated_by: actorId,
    created_at: new Date(),
    updated_at: new Date(),
    archived_at: null,
  };
}

export function createClassificationManagementService({ repository, mainAIService } = {}) {
  if (!repository) throw new TypeError("Classification management repository is required.");
  return Object.freeze({
    async list({ ownerUserId, typeKey, status = "ALL", search = "" } = {}) {
      const actor = Number(ownerUserId);
      if (!Number.isSafeInteger(actor) || actor < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      if (!["ALL", "DRAFT", "ACTIVE", "ARCHIVED"].includes(status)) fail("Invalid management status.", "CLASSIFICATION_MANAGEMENT_STATUS_INVALID");
      return repository.list({ typeKey, status, search: String(search || "").trim().slice(0, 120) });
    },

    async generate({ ownerUserId, instruction = "", responseLanguage = "auto" } = {}) {
      const actor = Number(ownerUserId);
      if (!Number.isSafeInteger(actor) || actor < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      if (!mainAIService || typeof mainAIService.generate !== "function") fail("Main AI is not available.", "AI_CLASSIFICATION_GENERATION_UNAVAILABLE", 503);

      const prompt = [
        "You are designing a production-grade Human Activity Classification management taxonomy.",
        "Generate exactly 20 MANAGEMENT DEFINITIONS, not classification values and not new classification types.",
        "There are exactly four fixed parent types and exactly five management domains under each parent.",
        "Return ONLY JSON: {\"managements\":[{\"management_key\":\"profession\",\"definition\":\"...\",\"purpose\":\"...\",\"scope\":{},\"attributes\":[{}],\"relationships\":[{}],\"generation_rules\":{},\"validation_rules\":{},\"ai_instructions\":\"...\"}]}",
        "For every management provide a precise domain definition, purpose, in-scope and out-of-scope boundaries, at least 3 useful attributes, meaningful relationships, rules for a later AI to generate actual records, validation rules to reject invalid/duplicate records, and dedicated detailed AI instructions.",
        "Do not generate examples as the management definitions. The next generation stage will create values such as Software Developer under Profession Management.",
        "The fixed catalogue is:",
        JSON.stringify(CLASSIFICATION_MANAGEMENT_CATALOG),
        "Use the exact management_key values from this catalogue. Do not add, omit, rename or duplicate keys.",
        instruction ? `Additional direction: ${String(instruction).trim().slice(0, 2000)}` : "",
        `Response language for explanatory text: ${responseLanguage}.`,
      ].filter(Boolean).join("\n");

      const response = await mainAIService.generate({
        message: prompt,
        responseLanguage,
        maxOutputTokens: 14000,
        thinkingLevel: "medium",
        mode: "main",
      });
      const parsed = parseJSON(response);
      const generated = parsed?.managements;
      if (!Array.isArray(generated) || generated.length !== CLASSIFICATION_MANAGEMENT_CATALOG.length) {
        fail("Main AI must return all 20 management definitions as valid JSON. Nothing was saved.", "AI_INVALID_CLASSIFICATION_MANAGEMENTS", 502);
      }

      const byKey = new Map();
      for (const item of generated) {
        const key = String(item?.management_key || "").trim().toLowerCase();
        if (!key || byKey.has(key)) fail("AI returned missing or duplicate management keys. Nothing was saved.", "AI_CLASSIFICATION_MANAGEMENT_DUPLICATE", 502);
        byKey.set(key, item);
      }
      const normalized = CLASSIFICATION_MANAGEMENT_CATALOG.map((expected) => {
        const item = byKey.get(expected.management_key);
        if (!item) fail(`AI omitted ${expected.display_name}. Nothing was saved.`, "AI_CLASSIFICATION_MANAGEMENT_MISSING", 502);
        return normalizeGeneratedManagement(item, expected, actor);
      });

      const existing = await Promise.all(normalized.map((item) => repository.findByKey(item.management_key)));
      const duplicates = existing.filter(Boolean).map((row) => row.management_key);
      if (duplicates.length) fail(`Management definitions already exist: ${duplicates.join(", ")}. No rows were saved.`, "CLASSIFICATION_MANAGEMENT_ALREADY_EXISTS", 409);

      const saved = await repository.createMany(normalized);
      return { generatedCount: generated.length, savedCount: saved.length, status: "DRAFT", managements: saved };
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
