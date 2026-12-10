import test from "node:test";
import assert from "node:assert/strict";
import { validateClassificationInput, createClassificationSlug, resolveClassificationType } from "../../../../src/modules/classification-management/domain/classificationPolicy.js";
import { createClassificationService } from "../../../../src/modules/classification-management/application/classificationService.js";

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
