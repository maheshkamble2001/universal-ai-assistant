import test from "node:test";
import assert from "node:assert/strict";
import { createResourceCollectionRequestService } from "../../../../../src/modules/task-collections/application/createResourceCollectionRequestService.js";

function setup(existing = []) {
  const submitted = [];
  const approvalService = {
    async list(input) { return { data: existing.filter(item => item.status === input.status) }; },
    async submit(input, actor) {
      submitted.push({ input, actor });
      return { requestId: `approval-${submitted.length}`, ...input };
    },
  };
  return { service: createResourceCollectionRequestService({ approvalService }), submitted };
}

const task = { id: 42, title: "Prepare market research" };
const resolution = { resourceRequests: [
  { capability: "web-search", resourceType: "TOOL", reason: "NO_TASK_ASSIGNED_RESOURCE_MATCH" },
  { capability: "pdf-export", resourceType: "UTILITY", reason: "NO_TASK_ASSIGNED_RESOURCE_MATCH" },
] };

test("submits missing resources through existing approval requests", async () => {
  const { service, submitted } = setup();
  const result = await service.submitMissing({ resourceResolution: resolution, task, ownerUserId: 7 });
  assert.equal(result.submitted, 2);
  assert.equal(submitted.length, 2);
  assert.equal(submitted[0].input.requestType, "RESOURCE_COLLECTION");
  assert.equal(submitted[0].input.target.taskId, "42");
  assert.equal(submitted[0].input.action.capability, "web-search");
  assert.equal(submitted[0].actor.userId, "7");
  assert.deepEqual(submitted[0].input.requiredPermissions, ["resources.request"]);
  assert.equal(JSON.stringify(submitted[0].input).includes("apiKey"), false);
});

test("does not create duplicate pending requests for the same task and capability", async () => {
  const existing = [{
    requestId: "already-open",
    requestType: "RESOURCE_COLLECTION",
    target: { taskId: "42" },
    action: { operation: "COLLECT_RESOURCE", capability: "web-search" },
    status: "PENDING_APPROVAL",
  }];
  const { service, submitted } = setup(existing);
  const result = await service.submitMissing({ resourceResolution: resolution, task, ownerUserId: 7 });
  assert.equal(result.alreadyRequested, 1);
  assert.equal(result.submitted, 1);
  assert.equal(result.requests[0].requestId, "already-open");
  assert.equal(submitted.length, 1);
  assert.equal(submitted[0].input.action.capability, "pdf-export");
});

test("validates task owner, task and request descriptors", async () => {
  const { service } = setup();
  await assert.rejects(() => service.submitMissing({ resourceResolution: resolution, task, ownerUserId: "bad" }), { code: "RESOURCE_REQUEST_OWNER_REQUIRED" });
  await assert.rejects(() => service.submitMissing({ resourceResolution: resolution, ownerUserId: 7 }), { code: "RESOURCE_REQUEST_TASK_REQUIRED" });
  await assert.rejects(() => service.submitMissing({ resourceResolution: {}, task, ownerUserId: 7 }), { code: "RESOURCE_REQUEST_DESCRIPTORS_REQUIRED" });
});

test("requires an approval service", () => {
  assert.throws(() => createResourceCollectionRequestService(), /approval service/);
});
