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
  assert.equal(submitted[0].input.plan.steps.some(step => /test|verify/i.test(step)), false);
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

const discovery = { scope: "GLOBAL_RESOURCE_ECOSYSTEM", candidates: [
  { domain: "AI_PROVIDERS_AND_MODELS", name: "Reasoning model", capability: "advanced-reasoning", description: "Reusable reasoning model", useCases: ["planning"], relevance: "GENERAL_CAPABILITY", priority: "HIGH" },
  { domain: "TOOLS_AND_INTEGRATIONS", name: "Browser automation", capability: "browser-automation", description: "Approved browser workflows", useCases: ["web research"], relevance: "FUTURE_OPTION", priority: "MEDIUM" },
] };

test("submits global resource discovery proposals to Admin approvals without requiring a task", async () => {
  const { service, submitted } = setup();
  const result = await service.submitDiscovered({ discovery, ownerUserId: 7 });
  assert.equal(result.submitted, 2);
  assert.equal(submitted.length, 2);
  assert.equal(submitted[0].input.requestType, "RESOURCE_COLLECTION");
  assert.equal(submitted[0].input.target.scope, "GLOBAL_RESOURCE_ECOSYSTEM");
  assert.equal(submitted[0].input.action.domain, "AI_PROVIDERS_AND_MODELS");
  assert.equal(submitted[0].input.action.capability, "advanced-reasoning");
  assert.equal(submitted[0].input.requiredPermissions[0], "resources.collect");
  assert.equal(submitted[0].actor.userId, "7");
  assert.equal(submitted[0].input.plan.adminSteps.length, 5);
  assert.equal(submitted[0].input.plan.adminSteps.some(step => /test|verify/i.test(step)), false);
});

test("deduplicates global resource requests by domain and capability", async () => {
  const existing = [{
    requestId: "global-existing", requestType: "RESOURCE_COLLECTION",
    target: { scope: "GLOBAL_RESOURCE_ECOSYSTEM", domain: "AI_PROVIDERS_AND_MODELS" },
    action: { capability: "advanced-reasoning" }, status: "PENDING_APPROVAL"
  }];
  const { service, submitted } = setup(existing);
  const result = await service.submitDiscovered({ discovery, ownerUserId: 7 });
  assert.equal(result.alreadyRequested, 1);
  assert.equal(result.submitted, 1);
  assert.equal(result.requests[0].requestId, "global-existing");
  assert.equal(submitted.length, 1);
});

test("validates global discovery input and requesting user", async () => {
  const { service } = setup();
  await assert.rejects(() => service.submitDiscovered({ discovery, ownerUserId: "bad" }), { code: "RESOURCE_REQUEST_OWNER_REQUIRED" });
  await assert.rejects(() => service.submitDiscovered({ discovery: {}, ownerUserId: 7 }), { code: "RESOURCE_DISCOVERY_RESULT_REQUIRED" });
});
