import test from "node:test";
import assert from "node:assert/strict";
import { CLASSIFICATION_MANAGEMENT_CATALOG } from "../../../../src/modules/classification-management/domain/classificationManagementCatalog.js";
import { createClassificationManagementService } from "../../../../src/modules/classification-management/application/classificationManagementService.js";

function makeDefinition(item) {
  return {
    management_key: item.management_key,
    definition: `${item.display_name} defines the domain, boundaries and governed records used to organize human work in a consistent and reusable way.`,
    purpose: `Provide a consistent way to manage ${item.display_name.toLowerCase()} across human tasks.`,
    scope: { in_scope: ["Core domain concepts", "Reusable records"], out_of_scope: ["Unrelated domain records"] },
    attributes: [{ key: "name", required: true }, { key: "description", required: true }, { key: "status", required: true }],
    relationships: [{ target: "related_management", type: "contextual" }],
    generation_rules: { count: 10, require_unique_names: true, generate_descriptions: true },
    validation_rules: { required_fields: ["name", "description"], reject_duplicates: true },
    ai_instructions: `Generate valid and reusable records for ${item.display_name}. Follow the scope, include required attributes, preserve relationships, reject duplicates, and return structured JSON only.`,
  };
}

function repositoryMock() {
  const rows = [];
  return {
    rows,
    findByKey: async (key) => rows.find((row) => row.management_key === key) || null,
    list: async () => rows,
    createMany: async (records) => { rows.push(...records.map((record, index) => ({ id: index + 1, ...record }))); return rows; },
    updateStatus: async (key, status, actorId) => {
      const row = rows.find((item) => item.management_key === key);
      if (!row) return null;
      Object.assign(row, { status, updated_by: actorId });
      return row;
    },
  };
}

test("generates exactly twenty validated management definitions as drafts", async () => {
  const repository = repositoryMock();
  const mainAIService = { generate: async () => ({ reply: JSON.stringify({ managements: CLASSIFICATION_MANAGEMENT_CATALOG.map(makeDefinition) }) }) };
  const service = createClassificationManagementService({ repository, mainAIService });
  const result = await service.generate({ ownerUserId: 1 });
  assert.equal(result.generatedCount, 20);
  assert.equal(result.savedCount, 20);
  assert.equal(repository.rows.length, 20);
  assert.ok(repository.rows.every((row) => row.status === "DRAFT" && row.source === "AI"));
  assert.equal(repository.rows.filter((row) => row.type_key === "human_identity").length, 5);
  assert.equal(repository.rows.filter((row) => row.type_key === "work").length, 5);
  assert.equal(repository.rows.filter((row) => row.type_key === "purpose_requirement").length, 5);
  assert.equal(repository.rows.filter((row) => row.type_key === "execution").length, 5);
});

test("malformed or incomplete AI output saves no management definitions", async () => {
  const repository = repositoryMock();
  const service = createClassificationManagementService({ repository, mainAIService: { generate: async () => ({ reply: '{"managements":[]}' }) } });
  await assert.rejects(() => service.generate({ ownerUserId: 1 }), { code: "AI_INVALID_CLASSIFICATION_MANAGEMENTS", statusCode: 502 });
  assert.equal(repository.rows.length, 0);
});

test("duplicate management keys are rejected before any database write", async () => {
  const repository = repositoryMock();
  const managements = CLASSIFICATION_MANAGEMENT_CATALOG.map(makeDefinition);
  managements[1].management_key = managements[0].management_key;
  const service = createClassificationManagementService({ repository, mainAIService: { generate: async () => ({ reply: JSON.stringify({ managements }) }) } });
  await assert.rejects(() => service.generate({ ownerUserId: 1 }), { code: "AI_CLASSIFICATION_MANAGEMENT_DUPLICATE", statusCode: 502 });
  assert.equal(repository.rows.length, 0);
});

test("existing management definitions prevent partial overwrite", async () => {
  const repository = repositoryMock();
  repository.rows.push({ management_key: "profession" });
  const service = createClassificationManagementService({
    repository,
    mainAIService: { generate: async () => ({ reply: JSON.stringify({ managements: CLASSIFICATION_MANAGEMENT_CATALOG.map(makeDefinition) }) }) },
  });
  await assert.rejects(() => service.generate({ ownerUserId: 1 }), { code: "CLASSIFICATION_MANAGEMENT_ALREADY_EXISTS", statusCode: 409 });
  assert.equal(repository.rows.length, 1);
});
