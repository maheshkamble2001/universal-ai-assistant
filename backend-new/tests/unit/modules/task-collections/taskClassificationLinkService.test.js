import test from "node:test";
import assert from "node:assert/strict";
import { createTaskClassificationLinkService } from "../../../../src/modules/task-collections/application/taskClassificationLinkService.js";

function setup(overrides = {}) {
  const calls = [];
  const repository = {
    async findOwnedCollection(input) { calls.push(["findOwnedCollection", input]); return { id: input.collectionId }; },
    async findOwnedTask(input) { calls.push(["findOwnedTask", input]); return { id: input.taskId, title: "Build Node.js API", description: "Use PostgreSQL database", domain_key: "it" }; },
    async findVisibleClassification(input) { calls.push(["findVisibleClassification", input]); return { id: input.classificationId, name: "Node.js", attributes_json: { domainKey: "it" } }; },
    async list(input) { calls.push(["list", input]); return [{ id: 5, classification_type: "skills", classification_id: 12 }]; },
    async searchVisibleClassifications(input) { calls.push(["searchVisibleClassifications", input]); return []; },
    async create(input) { calls.push(["create", input]); return { id: 5, ...input }; },
    async archive(input) { calls.push(["archive", input]); return true; },
    async updateRelationship(input) { calls.push(["updateRelationship", input]); return true; },
    ...overrides,
  };
  return { service: createTaskClassificationLinkService({ repository }), calls };
}

test("classification link creation validates task ownership and visible classification", async () => {
  const { service, calls } = setup();
  const result = await service.create({ collectionId: 7, taskId: 8, ownerUserId: 9, input: { classificationType: "skills", classificationId: 12, relationshipType: "USES" } });
  assert.equal(result[0].classification_type, "skills");
  assert.deepEqual(calls.find(([name]) => name === "findVisibleClassification")[1], { classificationType: "skills", classificationId: 12, ownerUserId: 9 });
  assert.deepEqual(calls.find(([name]) => name === "create")[1], { collectionId: 7, taskId: 8, classificationType: "skills", classificationId: 12, relationshipType: "USES", createdByUserId: 9 });
});

test("classification link rejects unsupported type and invalid relationship", async () => {
  const { service } = setup();
  await assert.rejects(service.create({ collectionId: 7, taskId: 8, ownerUserId: 9, input: { classificationType: "unknown", classificationId: 12 } }), error => error.code === "CLASSIFICATION_TYPE_INVALID");
  await assert.rejects(service.create({ collectionId: 7, taskId: 8, ownerUserId: 9, input: { classificationType: "skills", classificationId: 12, relationshipType: "HACKS" } }), error => error.code === "TASK_CLASSIFICATION_RELATIONSHIP_INVALID");
});

test("classification link rejects inaccessible or archived classification records", async () => {
  const { service } = setup({ async findVisibleClassification() { return null; } });
  await assert.rejects(service.create({ collectionId: 7, taskId: 8, ownerUserId: 9, input: { classificationType: "skills", classificationId: 12 } }), error => error.code === "CLASSIFICATION_RECORD_NOT_FOUND" && error.statusCode === 404);
});

test("classification links require an owned active task", async () => {
  const { service } = setup({ async findOwnedTask() { return null; } });
  await assert.rejects(service.list({ collectionId: 7, taskId: 8, ownerUserId: 9 }), error => error.code === "NOT_FOUND" && error.statusCode === 404);
});

test("classification link archive is scoped to the owned task", async () => {
  const { service, calls } = setup();
  await service.archive({ collectionId: 7, taskId: 8, linkId: 5, ownerUserId: 9 });
  assert.deepEqual(calls.find(([name]) => name === "archive")[1], { collectionId: 7, taskId: 8, linkId: 5 });
});

test("classification link rejects a record from a different domain", async () => {
  const { service, calls } = setup({
    async findOwnedCollection(input) { return { id: input.collectionId, domain_key: "it" }; },
    async findVisibleClassification(input) { return { id: input.classificationId, name: "Generic Skill", attributes_json: { domainKey: "personal" } }; },
  });
  await assert.rejects(
    service.create({ collectionId: 7, taskId: 8, ownerUserId: 9, input: { classificationType: "skills", classificationId: 12 } }),
    error => error.code === "TASK_CLASSIFICATION_DOMAIN_MISMATCH" && error.statusCode === 409,
  );
  assert.equal(calls.some(([name]) => name === "create"), false);
});

test("independent task can be linked to an accessible classification record", async () => {
  const { service, calls } = setup({
    async findOwnedTask(input) { calls.push(["findOwnedTaskIndependent", input]); return { id: input.taskId, collection_id: null, domain_key: null }; },
  });
  const result = await service.create({ taskId: 12, ownerUserId: 9, input: { classificationType: "skills", classificationId: 12 } });
  assert.equal(result[0].classification_type, "skills");
  assert.deepEqual(calls.find(([name]) => name === "findOwnedTaskIndependent")[1], { collectionId: null, taskId: 12, ownerUserId: 9 });
  assert.equal(calls.find(([name]) => name === "create")[1].collectionId, null);
});

test("independent task classification links can be listed and archived", async () => {
  const { service, calls } = setup({
    async findOwnedTask(input) { calls.push(["findOwnedTaskIndependent", input]); return { id: input.taskId, collection_id: null, domain_key: null }; },
  });
  await service.list({ taskId: 12, ownerUserId: 9 });
  await service.archive({ taskId: 12, linkId: 5, ownerUserId: 9 });
  assert.deepEqual(calls.filter(([name]) => name === "list").map(([, input]) => input.collectionId), [null, null]);
  assert.equal(calls.find(([name]) => name === "archive")[1].collectionId, null);
});

test("independent task classification link enforces matching task domain", async () => {
  const { service, calls } = setup({
    async findOwnedTask(input) { return { id: input.taskId, collection_id: null, domain_key: "it" }; },
    async findVisibleClassification(input) { return { id: input.classificationId, attributes_json: { domainKey: "personal" } }; },
  });
  await assert.rejects(service.create({ taskId: 12, ownerUserId: 9, input: { classificationType: "skills", classificationId: 12 } }), error => error.code === "TASK_CLASSIFICATION_DOMAIN_MISMATCH");
  assert.equal(calls.some(([name]) => name === "create"), false);
});

test("classification relationship can be updated with an allowed value", async () => {
  const { service, calls } = setup();
  const result = await service.updateRelationship({ collectionId: 7, taskId: 8, linkId: 5, ownerUserId: 9, relationshipType: "uses" });
  assert.equal(result[0].classification_id, 12);
  assert.deepEqual(calls.find(([name]) => name === "updateRelationship")[1], { collectionId: 7, taskId: 8, linkId: 5, relationshipType: "USES" });
});

test("classification relationship update rejects invalid values and missing links", async () => {
  const { service } = setup();
  await assert.rejects(service.updateRelationship({ collectionId: 7, taskId: 8, linkId: 5, ownerUserId: 9, relationshipType: "HACKS" }), error => error.code === "TASK_CLASSIFICATION_RELATIONSHIP_INVALID");
  const missing = setup({ async updateRelationship() { return false; } });
  await assert.rejects(missing.service.updateRelationship({ collectionId: 7, taskId: 8, linkId: 5, ownerUserId: 9, relationshipType: "USES" }), error => error.code === "TASK_CLASSIFICATION_LINK_NOT_FOUND" && error.statusCode === 404);
});

test("AI context resolves only active visible classifications for the owned task", async () => {
  const { service, calls } = setup();
  const result = await service.listForAI({ collectionId: 7, taskId: 8, ownerUserId: 9 });
  assert.deepEqual(result, [{
    classificationType: "skills",
    classificationId: 12,
    name: "Node.js",
    slug: "",
    relationshipType: "RELATED_TO",
  }]);
  assert.deepEqual(calls.find(([name]) => name === "findOwnedTask")[1], { collectionId: 7, taskId: 8, ownerUserId: 9 });
  assert.deepEqual(calls.find(([name]) => name === "findVisibleClassification")[1], { classificationType: "skills", classificationId: 12, ownerUserId: 9 });
});

test("AI context excludes classifications outside the task domain or no longer visible", async () => {
  const domainMismatch = setup({
    async findOwnedCollection(input) { return { id: input.collectionId, domain_key: "it" }; },
    async findVisibleClassification(input) { return { id: input.classificationId, name: "Personal skill", attributes_json: { domainKey: "personal" } }; },
  });
  assert.deepEqual(await domainMismatch.service.listForAI({ collectionId: 7, taskId: 8, ownerUserId: 9 }), []);
  const hidden = setup({ async findVisibleClassification() { return null; } });
  assert.deepEqual(await hidden.service.listForAI({ collectionId: 7, taskId: 8, ownerUserId: 9 }), []);
});

test("classification suggestions return only matching, unlinked, domain-compatible records", async () => {
  const { service, calls } = setup({
    async searchVisibleClassifications(input) {
      calls.push(["searchVisibleClassifications", input]);
      return [
        { classificationType: "skills", id: 12, name: "Node.js", slug: "node-js", description: "Runtime", attributes_json: { domainKey: "it" } },
        { classificationType: "tools", id: 21, name: "PostgreSQL", slug: "postgresql", description: "Database", attributes_json: { domainKey: "it" } },
        { classificationType: "tools", id: 22, name: "PostgreSQL for Personal Use", slug: "postgresql-personal", description: "Database", attributes_json: { domainKey: "personal" } },
      ];
    },
  });
  const suggestions = await service.suggestForTask({ collectionId: 7, taskId: 8, ownerUserId: 9 });
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].classificationType, "tools");
  assert.equal(suggestions[0].classificationId, 21);
  assert.equal(suggestions[0].matchStrength, "HIGH");
  assert.ok(suggestions[0].matchedTerms.includes("postgresql"));
  const search = calls.find(([name]) => name === "searchVisibleClassifications")[1];
  assert.equal(search.ownerUserId, 9);
  assert.ok(search.searchTerms.includes("node.js"));
  assert.ok(search.searchTerms.includes("postgresql"));
});

test("classification suggestions are empty when task text has no searchable terms", async () => {
  const { service } = setup({ async findOwnedTask(input) { return { id: input.taskId, title: "Do it", description: "A task" }; } });
  assert.deepEqual(await service.suggestForTask({ collectionId: 7, taskId: 8, ownerUserId: 9 }), []);
});

test("classification suggestions reject tasks not owned by the requesting user", async () => {
  const { service } = setup({ async findOwnedTask() { return null; } });
  await assert.rejects(service.suggestForTask({ collectionId: 7, taskId: 8, ownerUserId: 9 }), error => error.code === "NOT_FOUND");
});
