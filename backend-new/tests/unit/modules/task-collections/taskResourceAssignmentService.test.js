import test from "node:test";
import assert from "node:assert/strict";
import { createTaskResourceAssignmentService } from "../../../../src/modules/task-collections/application/taskResourceAssignmentService.js";

function setup({ missingTable = false, archivedTask = false, resourceSharingPolicy = null } = {}) {
  const rows = [];
  const Task = { async findOne({ where }) { return where.id === 10 && where.owner_user_id === 7 && where.archived_at === null && !archivedTask ? { id: 10, owner_user_id: 7, archived_at: null } : null; } };
  const TaskResourceAssignment = {
    async findAll() {
      if (missingTable) throw Object.assign(new Error('relation "task_resource_assignments" does not exist'), { original: { code: "42P01" } });
      return rows.filter(row => row.status === "ACTIVE");
    },
    async findOne({ where }) {
      if (missingTable) throw Object.assign(new Error('relation "task_resource_assignments" does not exist'), { original: { code: "42P01" } });
      return rows.find(row => row.owner_user_id === where.owner_user_id && row.task_id === where.task_id && row.status === "ACTIVE" && (!where.id || row.id === where.id) && (!where.resource_type || row.resource_type === where.resource_type) && (where.is_primary !== true || row.is_primary)) || null;
    },
    async update(values, { where }) {
      rows.filter(row => row.owner_user_id === where.owner_user_id && row.task_id === where.task_id && row.resource_type === where.resource_type && row.status === "ACTIVE").forEach(row => Object.assign(row, values));
    },
    async create(input) {
      const row = { id: rows.length + 1, ...input, async update(changes) { Object.assign(this, changes); } };
      rows.push(row);
      return row;
    },
  };
  const TaskResource = {
    async findOne({ where }) {
      return where.id === 55 && where.owner_user_id === 7 && where.status === "ACTIVE" && where.archived_at === null
        ? { id: 55, owner_user_id: 7, resource_type: "TOOL", resource_key: "github-cli", display_name: "GitHub CLI", configuration_json: { scope: "read" }, capabilities_json: ["web-search"], status: "ACTIVE" }
        : null;
    },
    async findAll({ where }) {
      if (where.id.includes(55)) return [{ id: 55, owner_user_id: 7, resource_type: "TOOL", resource_key: "github-cli", display_name: "GitHub CLI", configuration_json: { scope: "read" }, capabilities_json: ["web-search"], status: "ACTIVE" }];
      if (where.id.includes(88)) return [{ id: 88, owner_user_id: 1, resource_type: "TOOL", resource_key: "admin-browser", display_name: "Admin Browser", configuration_json: { enabled: true }, capabilities_json: ["browser-automation"], status: "ACTIVE", archived_at: null }];
      return [];
    },
  };
  const runtimeModelMapping = {
    async resolveEligibleModels() { return [{ providerId: "groq", modelKey: "llama-3.3-70b-versatile" }]; },
    async getSummary() { return { mappings: [{ eligible: true, providerId: "groq", modelKey: "llama-3.3-70b-versatile", displayName: "Llama 3.3" }] }; },
  };
  return { service: createTaskResourceAssignmentService({ Task, TaskResourceAssignment, TaskResource, runtimeModelMapping, resourceSharingPolicy }), rows };
}

test("lists only eligible managed AI model options", async () => {
  const { service } = setup();
  const options = await service.listAvailableAIModels();
  assert.equal(options.length, 1);
  assert.equal(options[0].providerId, "groq");
});

test("creates a primary AI model assignment for an owned task", async () => {
  const { service } = setup();
  const row = await service.create({ ownerUserId: 7, taskId: 10, input: {
    resourceType: "AI_MODEL", resourceKey: "groq:llama-3.3-70b-versatile",
    providerSlug: "groq", modelKey: "llama-3.3-70b-versatile", isPrimary: true,
  } });
  assert.equal(row.is_primary, true);
  assert.equal(row.task_id, 10);
  assert.equal(row.owner_user_id, 7);
});

test("rejects a model that is not enabled, tested and mapped", async () => {
  const { service } = setup();
  await assert.rejects(service.create({ ownerUserId: 7, taskId: 10, input: {
    resourceType: "AI_MODEL", resourceKey: "groq:disabled", providerSlug: "groq", modelKey: "disabled",
  } }), error => error.code === "AI_MODEL_NOT_ELIGIBLE" && error.statusCode === 409);
});

test("does not prevent Main AI execution when the additive assignment table is not installed", async () => {
  const { service } = setup({ missingTable: true });
  assert.deepEqual(await service.list({ ownerUserId: 7, taskId: 10 }), []);
  assert.equal(await service.getPrimaryAIModel({ ownerUserId: 7, taskId: 10 }), null);
});

test("rejects resource reads for a task owned by another user", async () => {
  const { service } = setup();
  await assert.rejects(service.list({ ownerUserId: 8, taskId: 10 }), error => error.code === "TASK_NOT_FOUND" && error.statusCode === 404);
});

test("assigns a reusable catalog resource to an owned task", async () => {
  const { service } = setup();
  const row = await service.create({ ownerUserId: 7, taskId: 10, input: { resourceType: "TOOL", resourceId: 55 } });
  assert.equal(row.resource_id, 55);
  assert.equal(row.resource_key, "github-cli");
  assert.equal(row.display_name, "GitHub CLI");
  assert.deepEqual(row.configuration_json, {
    scope: "read",
    aetherResourceProvenance: { source: "USER", catalogOwnerUserId: 7, assignedByUserId: 7 },
  });
});

test("rejects catalog resources that are unavailable or owned by another user", async () => {
  const { service } = setup();
  await assert.rejects(service.create({ ownerUserId: 8, taskId: 10, input: { resourceType: "TOOL", resourceId: 55 } }), error => error.code === "TASK_NOT_FOUND");
  await assert.rejects(service.create({ ownerUserId: 7, taskId: 10, input: { resourceType: "TOOL", resourceId: 99 } }), error => error.code === "RESOURCE_CATALOG_ITEM_NOT_FOUND");
});


test("updates configuration only for an active assignment owned by the task owner", async () => {
  const { service } = setup();
  const assigned = await service.create({ ownerUserId: 7, taskId: 10, input: { resourceType: "TOOL", resourceId: 55 } });
  const updated = await service.updateConfiguration({
    ownerUserId: 7, taskId: 10, assignmentId: assigned.id,
    configuration: { execution: { enabled: true, operation: "READ", input: { path: "README.md" } } },
  });
  assert.deepEqual(updated.configuration_json, {
    execution: { enabled: true, operation: "READ", input: { path: "README.md" } },
    aetherResourceProvenance: { source: "USER", catalogOwnerUserId: 7, assignedByUserId: 7 },
  });
  await assert.rejects(service.updateConfiguration({
    ownerUserId: 8, taskId: 10, assignmentId: assigned.id, configuration: {},
  }), error => error.code === "TASK_NOT_FOUND");
});

test("rejects non-object task resource configuration", async () => {
  const { service } = setup();
  const assigned = await service.create({ ownerUserId: 7, taskId: 10, input: { resourceType: "TOOL", resourceId: 55 } });
  await assert.rejects(service.updateConfiguration({
    ownerUserId: 7, taskId: 10, assignmentId: assigned.id, configuration: ["invalid"],
  }), error => error.code === "INVALID_RESOURCE_CONFIGURATION");
});

test("rejects resource assignment operations for archived tasks", async () => {
  const { service } = setup({ archivedTask: true });
  await assert.rejects(service.create({ ownerUserId: 7, taskId: 10, input: {
    resourceType: "AI_MODEL", resourceKey: "groq:llama-3.3-70b-versatile",
    providerSlug: "groq", modelKey: "llama-3.3-70b-versatile",
  } }), error => error.code === "TASK_NOT_FOUND" && error.statusCode === 404);
});


test("exposes capability metadata only from resources attached to the owned task", async () => {
  const { service } = setup();
  await service.create({ ownerUserId: 7, taskId: 10, input: { resourceType: "TOOL", resourceId: 55 } });
  const capabilities = await service.listAvailableCapabilities({ ownerUserId: 7, taskId: 10 });
  assert.equal(capabilities.length, 1);
  assert.equal(capabilities[0].source, "task");
  assert.equal(capabilities[0].type, "TOOL");
  assert.deepEqual(capabilities[0].capabilities, ["web-search"]);
  assert.equal(capabilities[0].enabled, true);
  assert.equal(capabilities[0].status, "available");
});

test("allows an Admin-shared catalog resource only through the injected sharing policy and records provenance", async () => {
  const adminResource = { id: 88, owner_user_id: 1, resource_type: "TOOL", resource_key: "admin-browser", display_name: "Admin Browser", configuration_json: { enabled: true }, capabilities_json: ["browser-automation"], status: "ACTIVE", archived_at: null };
  const resourceSharingPolicy = {
    async resolveForTask({ resourceId, resourceType, taskOwnerUserId }) {
      assert.equal(resourceId, 88);
      assert.equal(resourceType, "TOOL");
      assert.equal(taskOwnerUserId, 7);
      return { resource: adminResource, source: "ADMIN" };
    },
  };
  const { service, rows } = setup({ resourceSharingPolicy });
  const assignment = await service.create({ ownerUserId: 7, taskId: 10, input: {
    resourceType: "TOOL", resourceId: 88,
    configuration: { aetherResourceProvenance: { source: "ADMIN", catalogOwnerUserId: 999 } },
  } });
  assert.equal(assignment.configuration_json.aetherResourceProvenance.source, "ADMIN");
  assert.equal(assignment.configuration_json.aetherResourceProvenance.catalogOwnerUserId, 1);
  assert.equal(assignment.configuration_json.aetherResourceProvenance.assignedByUserId, 7);
  const capabilities = await service.listAvailableCapabilities({ ownerUserId: 7, taskId: 10 });
  assert.equal(capabilities[0].source, "admin");
  assert.equal(capabilities[0].provenance, "ADMIN");
  assert.deepEqual(capabilities[0].capabilities, ["browser-automation"]);
  assert.equal(rows.length, 1);
});

test("denies cross-owner catalog resources when no Admin sharing policy authorizes them", async () => {
  const { service } = setup();
  await assert.rejects(service.create({ ownerUserId: 7, taskId: 10, input: {
    resourceType: "TOOL", resourceId: 88,
  } }), error => error.code === "RESOURCE_CATALOG_ITEM_NOT_FOUND" && error.statusCode === 404);
});

test("does not allow callers to forge Admin provenance in assignment configuration", async () => {
  const { service } = setup();
  const assignment = await service.create({ ownerUserId: 7, taskId: 10, input: {
    resourceType: "TOOL", resourceId: 55,
    configuration: { aetherResourceProvenance: { source: "ADMIN", catalogOwnerUserId: 1 } },
  } });
  assert.equal(assignment.configuration_json.aetherResourceProvenance.source, "USER");
  const capabilities = await service.listAvailableCapabilities({ ownerUserId: 7, taskId: 10 });
  assert.equal(capabilities[0].source, "task");
  assert.equal(capabilities[0].provenance, "USER");
});

test("preserves trusted Admin provenance when task resource configuration is updated", async () => {
  const adminResource = { id: 88, owner_user_id: 1, resource_type: "TOOL", resource_key: "admin-browser", display_name: "Admin Browser", configuration_json: { enabled: true }, capabilities_json: ["browser-automation"], status: "ACTIVE", archived_at: null };
  const resourceSharingPolicy = { async resolveForTask() { return { resource: adminResource, source: "ADMIN" }; } };
  const { service } = setup({ resourceSharingPolicy });
  const assigned = await service.create({ ownerUserId: 7, taskId: 10, input: { resourceType: "TOOL", resourceId: 88 } });
  const updated = await service.updateConfiguration({
    ownerUserId: 7, taskId: 10, assignmentId: assigned.id,
    configuration: { execution: { operation: "READ" }, aetherResourceProvenance: { source: "USER" } },
  });
  assert.equal(updated.configuration_json.aetherResourceProvenance.source, "ADMIN");
  assert.equal(updated.configuration_json.aetherResourceProvenance.catalogOwnerUserId, 1);
  assert.deepEqual(updated.configuration_json.execution, { operation: "READ" });
  const capabilities = await service.listAvailableCapabilities({ ownerUserId: 7, taskId: 10 });
  assert.equal(capabilities.length, 1);
  assert.equal(capabilities[0].provenance, "ADMIN");
});

test("task configuration cannot re-enable an Admin-disabled shared resource", async () => {
  const disabledAdminResource = { id: 88, owner_user_id: 1, resource_type: "TOOL", resource_key: "admin-browser", display_name: "Admin Browser", configuration_json: { enabled: false }, capabilities_json: ["browser-automation"], status: "ACTIVE", archived_at: null };
  const resourceSharingPolicy = { async resolveForTask() { return { resource: disabledAdminResource, source: "ADMIN" }; } };
  const { service } = setup({ resourceSharingPolicy });
  await service.create({ ownerUserId: 7, taskId: 10, input: {
    resourceType: "TOOL", resourceId: 88, configuration: { enabled: true },
  } });
  const capabilities = await service.listAvailableCapabilities({ ownerUserId: 7, taskId: 10 });
  assert.equal(capabilities.length, 1);
  assert.equal(capabilities[0].enabled, false);
});
