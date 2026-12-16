import test from "node:test";
import assert from "node:assert/strict";
import { validateClassificationInput, createClassificationSlug, resolveClassificationType } from "../../../../src/modules/classification-management/domain/classificationPolicy.js";
import { createClassificationService } from "../../../../src/modules/classification-management/application/classificationService.js";
import { createClassificationRepository } from "../../../../src/modules/classification-management/infrastructure/createClassificationRepository.js";

test("normalizes classification names and slugs", () => {
  assert.equal(createClassificationSlug("  Software   Developer "), "software-developer");
  assert.deepEqual(validateClassificationInput({ name: " Doctor ", description: " Health " }).value, {
    name: "Doctor", slug: "doctor", description: "Health",
  });
});

test("rejects invalid names, parent IDs and statuses", () => {
  assert.equal(validateClassificationInput({ name: "x" }).code, "CLASSIFICATION_NAME_INVALID");
  assert.equal(validateClassificationInput({ name: "Doctor", parentId: "bad" }).code, "CLASSIFICATION_PARENT_INVALID");
  assert.equal(validateClassificationInput({ status: "DELETED" }, { partial: true }).code, "CLASSIFICATION_STATUS_INVALID");
});

test("validates snake-case parent IDs and bounded record codes", () => {
  assert.deepEqual(validateClassificationInput({ name: "Team Lead", parent_id: "12", code: "TEAM_LEAD" }).value, {
    name: "Team Lead", slug: "team-lead", description: "", parent_id: 12, code: "TEAM_LEAD",
  });
  assert.equal(validateClassificationInput({ name: "Team Lead", parent_id: "not-an-id" }).code, "CLASSIFICATION_PARENT_INVALID");
  assert.equal(validateClassificationInput({ name: "Team Lead", code: "X".repeat(81) }).code, "CLASSIFICATION_CODE_INVALID");
});

test("only known classification types resolve", () => {
  assert.equal(resolveClassificationType("professions").tableName, "classification_professions");
  assert.equal(resolveClassificationType("unknown"), null);
});

test("creates user-owned manual records and checks parent scope", async () => {
  const calls = [];
  const repository = {
    findParent: async ({ id }) => id === 9 ? { id } : null,
    create: async ({ values }) => { calls.push(values); return { id: 1, ...values }; },
    findVisible: async () => null,
    list: async () => ({ count: 0, rows: [] }),
    update: async () => null,
  };
  const service = createClassificationService({ repository });
  const result = await service.create({ type: "professions", ownerUserId: 7, input: { name: "Software Developer", parentId: 9 } });
  assert.equal(result.source, "MANUAL");
  assert.equal(result.owner_user_id, 7);
  assert.equal(result.created_by, 7);
  assert.equal(calls[0].parent_id, 9);
  await assert.rejects(() => service.create({ type: "professions", ownerUserId: 7, input: { name: "Doctor", parentId: 404 } }), { code: "CLASSIFICATION_PARENT_NOT_FOUND" });
});

test("does not allow users to update or archive system records", async () => {
  const repository = {
    findVisible: async () => ({ id: 1, visibility_scope: "SYSTEM" }),
    update: async () => { throw new Error("must not update"); },
    list: async () => ({ count: 0, rows: [] }),
    create: async () => null,
    findParent: async () => null,
  };
  const service = createClassificationService({ repository });
  await assert.rejects(() => service.update({ type: "roles", id: 1, ownerUserId: 7, input: { name: "Admin" } }), { code: "CLASSIFICATION_NOT_EDITABLE" });
  await assert.rejects(() => service.archive({ type: "roles", id: 1, ownerUserId: 7 }), { code: "CLASSIFICATION_NOT_ARCHIVABLE" });
});

test("collects manual type candidates as pending without promoting them", async () => {
  const calls = [];
  const repository = {
    findCandidateByKey: async () => null,
    createCandidate: async (values) => { calls.push(values); return { id: 12, ...values }; },
    listCandidates: async (query) => ({ count: 0, rows: [], query }),
  };
  const service = createClassificationService({ repository });
  const created = await service.createCandidate({
    ownerUserId: 7,
    input: { candidate_name: "  Knowledge Domain ", candidate_kind: "TYPE", proposed_dimension_key: "CAPABILITIES" },
  });
  assert.equal(created.candidate_key, "knowledge_domain");
  assert.equal(created.review_status, "PENDING");
  assert.equal(created.source, "MANUAL");
  assert.equal(created.submitted_by, 7);
  assert.equal(calls.length, 1);
  const listed = await service.listCandidates({ ownerUserId: 7, kind: "TYPE", status: "PENDING" });
  assert.equal(listed.count, 0);
});

test("rejects duplicate candidate keys and validates review merge targets", async () => {
  const existing = { id: 3, candidate_key: "occupation", candidate_kind: "TYPE" };
  const repository = {
    findCandidateByKey: async () => existing,
    findCandidate: async (id) => id === 3 ? existing : null,
    createCandidate: async () => { throw new Error("must not create duplicate"); },
    updateCandidate: async () => { throw new Error("must not review invalid target"); },
  };
  const service = createClassificationService({ repository });
  await assert.rejects(
    () => service.createCandidate({ ownerUserId: 7, input: { candidate_name: "Occupation" } }),
    { code: "CLASSIFICATION_CANDIDATE_DUPLICATE", statusCode: 409 },
  );
  await assert.rejects(
    () => service.reviewCandidate({ ownerUserId: 7, id: 3, input: { action: "MERGED", possible_duplicate_of: 3 } }),
    { code: "CLASSIFICATION_CANDIDATE_MERGE_TARGET_REQUIRED" },
  );
});

test("detects possible duplicate and overlap candidates without changing records", async () => {
  const primary = { id: 1, candidate_name: "Profession", candidate_key: "profession", candidate_kind: "TYPE", proposed_dimension_key: "WORK_IDENTITY" };
  const pool = [
    { id: 2, candidate_name: "Occupation", candidate_key: "occupation", candidate_kind: "TYPE", proposed_dimension_key: "WORK_IDENTITY" },
    { id: 3, candidate_name: "Task Type", candidate_key: "task_type", candidate_kind: "TYPE", proposed_dimension_key: "WORK_NATURE" },
  ];
  const repository = {
    findCandidate: async () => primary,
    listCandidatesForComparison: async () => pool,
  };
  const service = createClassificationService({ repository });
  const result = await service.detectCandidateOverlaps({ ownerUserId: 7, id: 1 });
  assert.equal(result.matches[0].candidate_name, "Occupation");
  assert.equal(result.matches[0].relation, "POSSIBLE_DUPLICATE");
  assert.equal(result.detectionMethod, "RULE_BASED_TEXT_AND_CURATED_CONCEPTS");
  assert.equal(result.automaticChanges, false);
  assert.equal(result.scannedCandidates, 2);
});

test("requires authentication and an existing candidate for overlap detection", async () => {
  const repository = { findCandidate: async () => null, listCandidatesForComparison: async () => [] };
  const service = createClassificationService({ repository });
  await assert.rejects(() => service.detectCandidateOverlaps({ ownerUserId: null, id: 1 }), { code: "AUTHENTICATION_REQUIRED" });
  await assert.rejects(() => service.detectCandidateOverlaps({ ownerUserId: 7, id: 404 }), { code: "CLASSIFICATION_CANDIDATE_NOT_FOUND" });
});

test("groups candidates by dimension with kind and review-status counts", async () => {
  const rows = [
    { id: 1, candidate_name: "Profession", candidate_kind: "TYPE", proposed_dimension_key: "WORK_IDENTITY", proposed_dimension_name: "Work Identity", review_status: "PENDING" },
    { id: 2, candidate_name: "Occupation", candidate_kind: "TYPE", proposed_dimension_key: "WORK_IDENTITY", proposed_dimension_name: "Work Identity", review_status: "IN_REVIEW" },
    { id: 3, candidate_name: "Seniority Level", candidate_kind: "ATTRIBUTE", proposed_dimension_key: "WORK_IDENTITY", proposed_dimension_name: "Work Identity", review_status: "PENDING" },
    { id: 4, candidate_name: "Shift", candidate_kind: "CONTEXT_DIMENSION", proposed_dimension_key: null, review_status: "ACCEPTED" },
  ];
  let query;
  const repository = { listCandidatesForGrouping: async (value) => { query = value; return rows; } };
  const service = createClassificationService({ repository });
  const result = await service.groupCandidates({ ownerUserId: 7, status: "ALL" });
  assert.equal(result.totalCandidates, 4);
  assert.equal(result.groups.length, 2);
  const workIdentity = result.groups.find((group) => group.dimension_key === "WORK_IDENTITY");
  assert.equal(workIdentity.total, 3);
  assert.equal(workIdentity.counts_by_kind.TYPE, 2);
  assert.equal(workIdentity.counts_by_kind.ATTRIBUTE, 1);
  assert.equal(workIdentity.counts_by_status.PENDING, 2);
  assert.equal(query.limit, 2000);
  assert.equal(result.groups.find((group) => group.dimension_key === "UNASSIGNED").dimension_name, "Unassigned Dimension");
});

test("validates candidate grouping filters and authentication", async () => {
  const service = createClassificationService({ repository: { listCandidatesForGrouping: async () => [] } });
  await assert.rejects(() => service.groupCandidates({ ownerUserId: null }), { code: "AUTHENTICATION_REQUIRED" });
  await assert.rejects(() => service.groupCandidates({ ownerUserId: 7, status: "UNKNOWN" }), { code: "CLASSIFICATION_CANDIDATE_STATUS_INVALID" });
  await assert.rejects(() => service.groupCandidates({ ownerUserId: 7, kind: "UNKNOWN" }), { code: "CLASSIFICATION_CANDIDATE_KIND_INVALID" });
});

test("validates parent ownership and availability for AI-generated records", async () => {
  const created = [];
  const repository = {
    findParent: async ({ id }) => id === 9 ? { id } : null,
    create: async ({ values }) => { created.push(values); return values; },
  };
  const service = createClassificationService({ repository });
  const valid = await service.createGenerated({
    type: "professions", ownerUserId: 7,
    input: { name: "Software Engineer", parentId: 9 },
  });
  assert.equal(valid.parent_id, 9);
  assert.equal(valid.source, "AI");
  assert.equal(valid.owner_user_id, 7);
  await assert.rejects(
    () => service.createGenerated({ type: "professions", ownerUserId: 7, input: { name: "Doctor", parentId: 404 } }),
    { code: "CLASSIFICATION_PARENT_NOT_FOUND", statusCode: 404 },
  );
  assert.equal(created.length, 1);
});


test("prevents duplicate names in the user's visible classification scope", async () => {
  let createCalls = 0;
  const repository = {
    findDuplicate: async ({ name }) => name.toLowerCase() === "doctor" ? { id: 8, name: "Doctor" } : null,
    create: async ({ values }) => { createCalls += 1; return values; },
    findVisible: async () => ({ id: 1, visibility_scope: "PERSONAL", owner_user_id: 7 }),
    update: async () => { throw new Error("duplicate update must not be saved"); },
  };
  const service = createClassificationService({ repository });
  await assert.rejects(
    () => service.create({ type: "professions", ownerUserId: 7, input: { name: "Doctor" } }),
    { code: "CLASSIFICATION_DUPLICATE", statusCode: 409 },
  );
  await assert.rejects(
    () => service.createGenerated({ type: "professions", ownerUserId: 7, input: { name: "Doctor" } }),
    { code: "CLASSIFICATION_DUPLICATE", statusCode: 409 },
  );
  await assert.rejects(
    () => service.update({ type: "professions", id: 1, ownerUserId: 7, input: { name: "Doctor" } }),
    { code: "CLASSIFICATION_DUPLICATE", statusCode: 409 },
  );
  assert.equal(createCalls, 0);
});

test("prevents moving a record under one of its descendants", async () => {
  const repository = {
    findVisible: async () => ({ id: 2, visibility_scope: "PERSONAL", owner_user_id: 7 }),
    findDuplicate: async () => null,
    findParent: async ({ id }) => id === 9 ? { id: 9, parent_id: 2 } : null,
    update: async () => { throw new Error("cyclic hierarchy must not be saved"); },
  };
  const service = createClassificationService({ repository });
  await assert.rejects(
    () => service.update({ type: "professions", id: 2, ownerUserId: 7, input: { parentId: 9 } }),
    { code: "CLASSIFICATION_PARENT_CYCLE" },
  );
});

test("prevents updating or archiving classification records referenced by other tables", async () => {
  const calls = [];
  const repository = {
    findVisible: async () => ({ id: 12, visibility_scope: "PERSONAL", owner_user_id: 7 }),
    findReferences: async ({ type, id }) => {
      calls.push({ type, id });
      return { relationshipCount: 1, aliasCount: 0, total: 1 };
    },
    update: async () => { throw new Error("referenced records must not be changed"); },
  };
  const service = createClassificationService({ repository });
  await assert.rejects(
    () => service.update({ type: "professions", id: 12, ownerUserId: 7, input: { name: "Updated Profession" } }),
    { code: "CLASSIFICATION_RECORD_IN_USE", statusCode: 409 },
  );
  await assert.rejects(
    () => service.archive({ type: "professions", id: 12, ownerUserId: 7 }),
    { code: "CLASSIFICATION_RECORD_IN_USE", statusCode: 409 },
  );
  assert.deepEqual(calls, [
    { type: "professions", id: 12 },
    { type: "professions", id: 12 },
  ]);
});

test("allows updates and archiving when no cross-table references exist", async () => {
  const updates = [];
  const repository = {
    findVisible: async () => ({ id: 13, visibility_scope: "PERSONAL", owner_user_id: 7 }),
    findReferences: async () => ({ relationshipCount: 0, aliasCount: 0, total: 0 }),
    update: async ({ values }) => { updates.push(values); return values; },
  };
  const service = createClassificationService({ repository });
  await service.update({ type: "professions", id: 13, ownerUserId: 7, input: { description: "Updated description" } });
  await service.archive({ type: "professions", id: 13, ownerUserId: 7 });
  assert.equal(updates.length, 2);
  assert.equal(updates[1].status, "ARCHIVED");
});

test("creates AI relationship links only between accessible existing records and never duplicates them", async () => {
  const created = [];
  const models = {
    professions: {
      findOne: async ({ where }) => where.id === 10 ? { id: 10 } : null,
    },
    roles: {
      findOne: async ({ where }) => where.id === 20 ? { id: 20 } : null,
    },
    relationships: {
      findOne: async ({ where }) => created.some((row) =>
        row.source_type === where.source_type && row.source_id === where.source_id &&
        row.target_type === where.target_type && row.target_id === where.target_id &&
        row.relationship_type === where.relationship_type) ? { id: 1 } : null,
      create: async (values) => { created.push(values); return values; },
    },
  };
  const repository = createClassificationRepository({ models });
  const first = await repository.createRelationshipIfMissing({
    sourceType: "professions", sourceId: 10, targetType: "roles", targetId: 20,
    relationshipType: "performs_role", ownerUserId: 7,
  });
  const duplicate = await repository.createRelationshipIfMissing({
    sourceType: "professions", sourceId: 10, targetType: "roles", targetId: 20,
    relationshipType: "performs_role", ownerUserId: 7,
  });
  const inaccessible = await repository.createRelationshipIfMissing({
    sourceType: "professions", sourceId: 999, targetType: "roles", targetId: 20,
    relationshipType: "performs_role", ownerUserId: 7,
  });
  assert.deepEqual(first, { created: true });
  assert.deepEqual(duplicate, { created: false, reason: "ALREADY_EXISTS" });
  assert.deepEqual(inaccessible, { created: false, reason: "RECORD_NOT_ACCESSIBLE" });
  assert.equal(created.length, 1);
  assert.equal(created[0].source_origin, "AI");
});

test("repository detects cross-type links, aliases, child records and active task links before allowing record changes", async () => {
  const queries = [];
  const makeModel = (name, rows = []) => ({
    findAll: async ({ where, attributes }) => {
      queries.push({ name, where, attributes });
      return rows;
    },
  });
  const models = {
    professions: makeModel("professions", [{ id: 21 }]),
    relationships: makeModel("relationships", [{ id: 31 }]),
    aliases: makeModel("aliases", [{ id: 41 }]),
    taskClassificationLinks: makeModel("taskClassificationLinks", [{ id: 51 }]),
  };
  const repository = createClassificationRepository({ models });
  const result = await repository.findReferences({ type: "professions", id: 11 });
  assert.deepEqual(result, {
    relationshipCount: 1,
    aliasCount: 1,
    childRecordCount: 1,
    taskLinkCount: 1,
    total: 4,
  });
  assert.equal(queries.length, 4);
  assert.equal(queries.some((query) => query.name === "professions" && query.where.parent_id === 11), true);
  assert.equal(queries.some((query) => query.name === "aliases" && query.where.classification_type === "professions" && query.where.classification_id === 11), true);
  assert.equal(queries.some((query) => query.name === "taskClassificationLinks" && query.where.classification_type === "professions" && query.where.classification_id === 11 && query.where.archived_at === null), true);
});


test("includes active Task Classification Links in classification list reference counts", async () => {
  const models = {
    professions: {
      findAndCountAll: async () => ({
        count: 1,
        rows: [{ id: 11, name: "Software Developer", get: () => ({ id: 11, name: "Software Developer" }) }],
      }),
      findAll: async () => [],
    },
    relationships: { findAll: async () => [] },
    aliases: { findAll: async () => [] },
    taskClassificationLinks: {
      findAll: async ({ where, attributes }) => {
        assert.equal(where.classification_type, "professions");
        assert.deepEqual(where.classification_id[Object.getOwnPropertySymbols(where.classification_id)[0]], [11]);
        assert.equal(where.archived_at, null);
        assert.deepEqual(attributes, ["classification_id"]);
        return [{ classification_id: 11 }, { classification_id: 11 }];
      },
    },
  };
  const repository = createClassificationRepository({ models });
  const result = await repository.list({ type: "professions", ownerUserId: 7, limit: 100 });
  assert.equal(result.rows[0].task_link_count, 2);
  assert.equal(result.rows[0].reference_count, 2);
  assert.equal(result.rows[0].has_references, true);
});

test("lists only the owner's active task links with task and collection details", async () => {
  const models = {
    taskClassificationLinks: {
      findAll: async ({ where }) => {
        assert.equal(where.classification_type, "professions");
        assert.equal(where.classification_id, 11);
        assert.equal(where.archived_at, null);
        return [
          { id: 31, task_id: 101, relationship_type: "PERFORMED_BY", created_at: "2026-01-01", source: "MANUAL" },
          { id: 32, task_id: 102, relationship_type: "REQUIRES", created_at: "2026-01-02", source: "AI" },
        ];
      },
    },
    tasks: {
      findAll: async ({ where }) => {
        assert.equal(where.owner_user_id, 7);
        assert.equal(where.archived_at, null);
        return [
          { id: 101, title: "Build API", status: "TODO", collection_id: 5 },
          { id: 102, title: "Standalone review", status: "IN_PROGRESS", collection_id: null },
        ];
      },
    },
    taskCollections: {
      findAll: async ({ where }) => {
        assert.equal(where.owner_user_id, 7);
        return [{ id: 5, name: "Backend Work" }];
      },
    },
  };
  const repository = createClassificationRepository({ models });
  const result = await repository.listTaskLinksForClassification({ type: "professions", id: 11, ownerUserId: 7 });
  assert.deepEqual(result.map((item) => ({
    task_id: item.task_id,
    task_title: item.task_title,
    collection_name: item.collection_name,
    relationship_type: item.relationship_type,
  })), [
    { task_id: 101, task_title: "Build API", collection_name: "Backend Work", relationship_type: "PERFORMED_BY" },
    { task_id: 102, task_title: "Standalone review", collection_name: "Standalone Task", relationship_type: "REQUIRES" },
  ]);
});

test("lists management records with batched reference counts instead of per-record queries", async () => {
  const calls = [];
  const makeReferenceModel = (name, rows) => ({
    findAll: async (query) => { calls.push({ name, query }); return rows; },
  });
  const models = {
    professions: {
      findAndCountAll: async () => ({
        count: 2,
        rows: [
          { id: 11, name: "Engineer", get: () => ({ id: 11, name: "Engineer" }) },
          { id: 12, name: "Doctor", get: () => ({ id: 12, name: "Doctor" }) },
        ],
      }),
      findAll: async (query) => { calls.push({ name: "children", query }); return [{ parent_id: 12 }]; },
    },
    relationships: makeReferenceModel("relationships", [
      { source_type: "professions", source_id: 11, target_type: "roles", target_id: 5 },
    ]),
    aliases: makeReferenceModel("aliases", [{ classification_id: 11 }]),
  };
  const repository = createClassificationRepository({ models });
  const result = await repository.list({ type: "professions", ownerUserId: 7, limit: 100 });
  assert.equal(result.count, 2);
  assert.deepEqual(result.rows.map(({ id, reference_count, has_references }) => ({ id, reference_count, has_references })), [
    { id: 11, reference_count: 2, has_references: true },
    { id: 12, reference_count: 1, has_references: true },
  ]);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls.map(({ name }) => name).sort(), ["aliases", "children", "relationships"]);
});


test("reference protection covers all twenty independent Management record tables", async () => {
  const typeKeys = [
    "professions", "roles", "designations", "skills", "expertise",
    "categories", "responsibilities", "departments", "businesses", "industries",
    "requirements", "goals", "objectives", "projects", "clients",
    "processes", "workflows", "locations", "resources", "tools",
  ];
  const queriedTypes = [];
  const models = Object.fromEntries(typeKeys.map((type) => [type, {
    findAll: async ({ where }) => {
      queriedTypes.push(type);
      assert.equal(where.parent_id, 77);
      return [{ id: 900 + queriedTypes.length }];
    },
  }]));
  models.relationships = {
    findAll: async ({ where }) => {
      assert.ok(Reflect.ownKeys(where).length > 0);
      return [
        { id: 1, source_type: "roles", source_id: 77, target_type: "professions", target_id: 2 },
        { id: 2, source_type: "professions", source_id: 3, target_type: "roles", target_id: 77 },
      ];
    },
  };
  models.aliases = {
    findAll: async ({ where }) => {
      assert.ok(typeKeys.includes(where.classification_type));
      assert.equal(where.classification_id, 77);
      return [{ id: 4 }];
    },
  };
  const repository = createClassificationRepository({ models });
  for (const type of typeKeys) {
    const result = await repository.findReferences({ type, id: 77 });
    assert.equal(result.childRecordCount, 1, `child reference lookup failed for ${type}`);
    assert.equal(result.relationshipCount, 2, `relationship lookup failed for ${type}`);
    assert.equal(result.aliasCount, 1, `alias lookup failed for ${type}`);
    assert.equal(result.total, 4);
  }
  assert.deepEqual(queriedTypes.sort(), [...typeKeys].sort());
});
