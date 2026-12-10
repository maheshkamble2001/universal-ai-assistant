import test from "node:test";
import assert from "node:assert/strict";
import { canAccessTaskCollection, createCollectionSlugBase, validateTaskCollection } from "../../../../src/modules/task-collections/domain/taskCollectionPolicy.js";

test("collection validation normalizes names and applies safe defaults", () => {
  assert.deepEqual(validateTaskCollection({ name: "  My   Tasks " }), {
    valid: true,
    value: { name: "My Tasks", description: "", visibility: "PRIVATE", source: "MANUAL", status: "ACTIVE" },
  });
});

test("collection validation rejects invalid values", () => {
  assert.equal(validateTaskCollection({ name: "" }).code, "COLLECTION_NAME_REQUIRED");
  assert.equal(validateTaskCollection({ name: "A" }).code, "COLLECTION_NAME_INVALID");
  assert.equal(validateTaskCollection({ name: "Work", visibility: "EVERYONE" }).code, "COLLECTION_VISIBILITY_INVALID");
  assert.equal(validateTaskCollection({ name: "Work", source: "UNKNOWN" }).code, "COLLECTION_SOURCE_INVALID");
  assert.equal(validateTaskCollection({ name: "Work", status: "DELETED" }).code, "COLLECTION_STATUS_INVALID");
});

test("collection slug normalization handles accents and punctuation", () => {
  assert.equal(createCollectionSlugBase("  Café & Tools! "), "cafe-tools");
});

test("collection access respects ownership and visibility", () => {
  const collection = { owner_user_id: 7, visibility: "PRIVATE" };
  assert.equal(canAccessTaskCollection({ collection, actorUserId: 7 }), true);
  assert.equal(canAccessTaskCollection({ collection, actorUserId: 8 }), false);
  assert.equal(canAccessTaskCollection({ collection: { ...collection, visibility: "WORKSPACE" }, actorUserId: 8, workspaceMember: true }), true);
  assert.equal(canAccessTaskCollection({ collection: { ...collection, visibility: "SHARED" }, actorUserId: 8 }), false);
  assert.equal(canAccessTaskCollection({ collection: { ...collection, visibility: "SHARED" }, actorUserId: 8, explicitlyShared: true }), true);
  assert.equal(canAccessTaskCollection({ collection: { ...collection, visibility: "PUBLIC" }, actorUserId: 8 }), true);
});
