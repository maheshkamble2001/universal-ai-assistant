import test from "node:test";
import assert from "node:assert/strict";
import { CLASSIFICATION_MANAGEMENT_CATALOG } from "../../../../src/modules/classification-management/domain/classificationManagementCatalog.js";
import { createClassificationManagementService } from "../../../../src/modules/classification-management/application/classificationManagementService.js";

function makeDefinition(item) {
  return {
    type_key: item.type_key,
    management_key: item.management_key,
    display_name: item.display_name,
    definition: `${item.display_name} defines the domain, boundaries and governed records used to organize human work in a consistent and reusable way.`,
    purpose: `Provide a consistent way to manage ${item.display_name.toLowerCase()} across human tasks.`,
    human_activity_relevance: `${item.display_name} directly supports the people, capabilities and activities involved in completing human tasks.`,
    scope: { in_scope: ["Core human activity concepts", "Reusable human-related records"], out_of_scope: ["Unrelated technical infrastructure"] },
    attributes: [{ key: "name", required: true }, { key: "description", required: true }, { key: "status", required: true }],
    relationships: [{ target: "related_management", type: "contextual" }],
    generation_rules: { count: 10, require_unique_names: true, generate_descriptions: true },
    validation_rules: { required_fields: ["name", "description"], reject_duplicates: true },
    ai_instructions: `Generate valid and reusable human-related records for ${item.display_name}. Follow the scope, include required attributes, preserve relationships, reject duplicates, and return structured JSON only.`,
  };
}

function repositoryMock() {
  const rows = [];
  return {
    rows,
    findByKey: async (key) => rows.find((row) => row.management_key === key) || null,
    list: async () => rows,
    createMany: async (records) => { rows.push(...records.map((record, index) => ({ id: index + 1, ...record }))); return records; },
    updateStatus: async (key, status, actorId) => {
      const row = rows.find((item) => item.management_key === key);
      if (!row) return null;
      Object.assign(row, { status, updated_by: actorId });
      return row;
    },
  };
}
function typeRegistryMock(types = ["human_identity", "work", "purpose_requirement", "execution"].map((key) => ({
  type_key: key, display_name: key, description: "Human activity domain", purpose: "Organize human activity management", status: "ACTIVE",
}))) {
  return {
    list: async () => ({ count: types.length, rows: types }),
    findByKey: async (key) => types.find((type) => type.type_key === key) || null,
  };
}
function serviceFor(repository, managements, types) {
  return createClassificationManagementService({
    repository,
    typeRegistryRepository: typeRegistryMock(types),
    mainAIService: { generate: async () => ({ reply: JSON.stringify({ managements }) }) },
  });
}

test("generates the original twenty human-related management collections as drafts", async () => {
  const repository = repositoryMock();
  const service = serviceFor(repository, CLASSIFICATION_MANAGEMENT_CATALOG.map(makeDefinition));
  const result = await service.generate({ ownerUserId: 1 });
  assert.equal(result.generatedCount, 20);
  assert.equal(result.savedCount, 20);
  assert.equal(repository.rows.length, 20);
  assert.ok(repository.rows.every((row) => row.status === "DRAFT" && row.source === "AI"));
  for (const typeKey of ["human_identity", "work", "purpose_requirement", "execution"]) {
    assert.equal(repository.rows.filter((row) => row.type_key === typeKey).length, 5);
  }
});

test("generates human-related management collections for an additional registered classification type", async () => {
  const repository = repositoryMock();
  const type = { type_key: "time_scheduling", display_name: "Time & Scheduling Classification", description: "Human time context", purpose: "Organize when people perform activities", status: "ACTIVE" };
  const item = {
    type_key: type.type_key,
    management_key: "time_scheduling_shift_pattern",
    display_name: "Shift Pattern Management",
    definition: "Defines recurring patterns that describe when people are expected or available to perform human activities across different contexts.",
    purpose: "Organize human availability and recurring work periods.",
    human_activity_relevance: "This collection represents when people are available and how human activities are arranged over time.",
    scope: { in_scope: ["Human availability", "Recurring work periods"], out_of_scope: ["Machine execution schedules"] },
    attributes: [{ key: "name" }, { key: "start_time" }, { key: "end_time" }],
    relationships: [{ target_management_key: "human_identity_profession", relationship: "availability_for" }],
    generation_rules: { require_unique_names: true },
    validation_rules: { reject_overlaps: true },
    ai_instructions: "Generate human-centered shift patterns with clear time boundaries, applicable contexts, and duplicate checks. Do not generate machine-only schedules or actual task logs.",
  };
  const service = serviceFor(repository, [item], [type]);
  const result = await service.generate({ ownerUserId: 1, typeKey: type.type_key });
  assert.equal(result.savedCount, 1);
  assert.equal(repository.rows[0].type_key, type.type_key);
  assert.equal(repository.rows[0].status, "DRAFT");
});

test("malformed or incomplete AI output saves no management definitions", async () => {
  const repository = repositoryMock();
  const service = createClassificationManagementService({
    repository,
    typeRegistryRepository: typeRegistryMock(),
    mainAIService: { generate: async () => ({ reply: '{"managements":[]}' }) },
  });
  await assert.rejects(() => service.generate({ ownerUserId: 1 }), { code: "AI_INVALID_CLASSIFICATION_MANAGEMENTS", statusCode: 502 });
  assert.equal(repository.rows.length, 0);
});

test("duplicate management keys are rejected before any database write", async () => {
  const repository = repositoryMock();
  const managements = CLASSIFICATION_MANAGEMENT_CATALOG.map(makeDefinition);
  managements[1].management_key = managements[0].management_key;
  const service = serviceFor(repository, managements);
  await assert.rejects(() => service.generate({ ownerUserId: 1 }), { code: "AI_CLASSIFICATION_MANAGEMENT_DUPLICATE", statusCode: 502 });
  assert.equal(repository.rows.length, 0);
});

test("existing management definitions prevent duplicate overwrite", async () => {
  const repository = repositoryMock();
  repository.rows.push({ management_key: "profession", type_key: "human_identity" });
  const service = serviceFor(repository, CLASSIFICATION_MANAGEMENT_CATALOG.map(makeDefinition));
  await assert.rejects(() => service.generate({ ownerUserId: 1 }), { code: "CLASSIFICATION_MANAGEMENT_ALREADY_EXISTS", statusCode: 409 });
  assert.equal(repository.rows.length, 1);
});
