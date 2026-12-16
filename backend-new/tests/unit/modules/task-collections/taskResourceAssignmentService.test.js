import test from "node:test";
import assert from "node:assert/strict";
import { createTaskResourceAssignmentService } from "../../../../src/modules/task-collections/application/taskResourceAssignmentService.js";

function setup({ missingTable = false } = {}) {
  const rows = [];
  const Task = { async findOne({ where }) { return where.id === 10 && where.owner_user_id === 7 ? { id: 10, owner_user_id: 7 } : null; } };
  const TaskResourceAssignment = {
    async findAll() {
      if (missingTable) throw Object.assign(new Error('relation "task_resource_assignments" does not exist'), { original: { code: "42P01" } });
      return rows.filter(row => row.status === "ACTIVE");
    },
    async findOne({ where }) {
      if (missingTable) throw Object.assign(new Error('relation "task_resource_assignments" does not exist'), { original: { code: "42P01" } });
      return rows.find(row => row.owner_user_id === where.owner_user_id && row.task_id === where.task_id && row.resource_type === where.resource_type && row.is_primary && row.status === "ACTIVE") || null;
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
  const runtimeModelMapping = {
    async resolveEligibleModels() { return [{ providerId: "groq", modelKey: "llama-3.3-70b-versatile" }]; },
    async getSummary() { return { mappings: [{ eligible: true, providerId: "groq", modelKey: "llama-3.3-70b-versatile", displayName: "Llama 3.3" }] }; },
  };
  return { service: createTaskResourceAssignmentService({ Task, TaskResourceAssignment, runtimeModelMapping }), rows };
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
