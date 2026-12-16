import test from "node:test";
import assert from "node:assert/strict";
import { createAdminResourceSharingPolicy } from "../../../../src/modules/task-collections/application/createAdminResourceSharingPolicy.js";

function setup({ adminRows = [{ id: 1 }], resource = null } = {}) {
  const calls = [];
  const User = { async findAll(input) { calls.push(["users", input]); return adminRows; } };
  const TaskResource = { async findOne(input) { calls.push(["resource", input]); return resource; } };
  return { policy: createAdminResourceSharingPolicy({ TaskResource, User }), calls };
}

test("resolves only an explicitly published active Master Admin resource", async () => {
  const resource = {
    id: 55, owner_user_id: 1, resource_type: "TOOL", status: "ACTIVE", archived_at: null,
    configuration_json: { aetherSharing: { enabled: true, audience: "ALL_TASK_OWNERS" } },
  };
  const { policy } = setup({ resource });
  const result = await policy.resolveForTask({ resourceId: 55, resourceType: "TOOL", taskOwnerUserId: 7 });
  assert.equal(result.source, "ADMIN");
  assert.equal(result.resource.id, 55);
});

test("does not share Admin resources unless explicitly published", async () => {
  const resource = {
    id: 55, owner_user_id: 1, resource_type: "TOOL", status: "ACTIVE", archived_at: null,
    configuration_json: {},
  };
  const { policy } = setup({ resource });
  assert.equal(await policy.resolveForTask({ resourceId: 55, resourceType: "TOOL", taskOwnerUserId: 7 }), null);
});

test("does not share resources owned by ordinary users", async () => {
  const resource = {
    id: 55, owner_user_id: 7, resource_type: "TOOL", status: "ACTIVE", archived_at: null,
    configuration_json: { aetherSharing: { enabled: true, audience: "ALL_TASK_OWNERS" } },
  };
  const { policy } = setup({ resource });
  assert.equal(await policy.resolveForTask({ resourceId: 55, resourceType: "TOOL", taskOwnerUserId: 8 }), null);
});

test("does not share disabled or archived resources", async () => {
  for (const resource of [
    { id: 55, owner_user_id: 1, resource_type: "TOOL", status: "DISABLED", archived_at: null, configuration_json: { aetherSharing: { enabled: true, audience: "ALL_TASK_OWNERS" } } },
    { id: 55, owner_user_id: 1, resource_type: "TOOL", status: "ACTIVE", archived_at: "now", configuration_json: { aetherSharing: { enabled: true, audience: "ALL_TASK_OWNERS" } } },
  ]) {
    const { policy } = setup({ resource });
    assert.equal(await policy.resolveForTask({ resourceId: 55, resourceType: "TOOL", taskOwnerUserId: 7 }), null);
  }
});

test("does not allow an Admin to share a resource with their own task through cross-owner policy", async () => {
  const resource = {
    id: 55, owner_user_id: 1, resource_type: "TOOL", status: "ACTIVE", archived_at: null,
    configuration_json: { aetherSharing: { enabled: true, audience: "ALL_TASK_OWNERS" } },
  };
  const { policy } = setup({ resource });
  assert.equal(await policy.resolveForTask({ resourceId: 55, resourceType: "TOOL", taskOwnerUserId: 1 }), null);
});

test("returns no share when no active Master Admin exists", async () => {
  const resource = {
    id: 55, owner_user_id: 1, resource_type: "TOOL", status: "ACTIVE", archived_at: null,
    configuration_json: { aetherSharing: { enabled: true, audience: "ALL_TASK_OWNERS" } },
  };
  const { policy } = setup({ adminRows: [], resource });
  assert.equal(await policy.resolveForTask({ resourceId: 55, resourceType: "TOOL", taskOwnerUserId: 7 }), null);
});
