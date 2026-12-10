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
