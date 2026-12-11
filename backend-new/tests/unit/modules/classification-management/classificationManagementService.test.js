import test from "node:test";
import assert from "node:assert/strict";
import { CLASSIFICATION_MANAGEMENT_CATALOG } from "../../../../src/modules/classification-management/domain/classificationManagementCatalog.js";
import { createClassificationManagementService } from "../../../../src/modules/classification-management/application/classificationManagementService.js";

function makeDefinition(item) {
  return {
    type_key: item.type_key,
    management_name: item.display_name,
    management_description: `${item.display_name} organizes a clearly defined human-related domain and explains the people, capabilities or activities covered by this Management Collection.`,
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
    management_name: "Shift Pattern Management",
    management_description: "Organizes recurring time patterns that describe when people are available or expected to perform human activities across different work and life contexts.",
  };
  const service = serviceFor(repository, [item], [type]);
  const result = await service.generate({ ownerUserId: 1, typeKey: type.type_key });
  assert.equal(result.savedCount, 1);
  assert.equal(repository.rows[0].type_key, type.type_key);
  assert.equal(repository.rows[0].status, "DRAFT");
  assert.equal(repository.rows[0].display_name, "Shift Pattern Management");
  assert.match(repository.rows[0].definition, /recurring time patterns/);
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
  managements[1].management_name = managements[0].management_name;
  const service = serviceFor(repository, managements);
  await assert.rejects(() => service.generate({ ownerUserId: 1 }), { code: "AI_CLASSIFICATION_MANAGEMENT_DUPLICATE", statusCode: 502 });
  assert.equal(repository.rows.length, 0);
});

test("existing fixed collections are excluded from AI generation and are not duplicated", async () => {
  const repository = repositoryMock();
  repository.rows.push({ management_key: "profession", type_key: "human_identity" });
  const remaining = CLASSIFICATION_MANAGEMENT_CATALOG.filter((item) => item.management_key !== "profession").map(makeDefinition);
  const service = serviceFor(repository, remaining);
  const result = await service.generate({ ownerUserId: 1 });
  assert.equal(result.savedCount, 19);
  assert.equal(repository.rows.filter((row) => row.management_key === "profession").length, 1);
  assert.equal(repository.rows.length, 20);
});
