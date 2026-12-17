import test from "node:test";
import assert from "node:assert/strict";
import { createAetherChangeScopeService } from "../../../../../src/modules/task-collections/application/createAetherChangeScopeService.js";

const actor = { userId: 1, roleId: 1, isMasterAdmin: true };
const recommendationId = "ability-13-failure-rate";
const scope = {
  scopeReady: true,
  affectedFiles: [{ path: "backend-new/src/modules/ai/example.js", reason: "Contains the affected behavior.", evidence: "Repository inspection confirmed the current implementation." }],
  affectedModules: ["AI application module"],
  currentBehavior: "Current behavior is bounded and documented.",
  proposedBehavior: "Adjust the identified behavior with regression coverage.",
  tests: ["Run the ability unit test.", "Run the Aether integration suite."],
  resources: [{ assignmentId: 41, operation: "UPDATE_FILE", access: "WRITE", purpose: "Apply the approved file change." }],
  schemaImpact: "NONE",
  risks: ["Regression risk is limited to the affected ability."],
  implementationSteps: ["Update the identified module.", "Add regression coverage."],
  acceptanceCriteria: ["The new regression test passes."],
  rollbackSteps: ["Revert the scoped code change."],
  postChangeVerification: ["Run the affected tests after implementation."],
};
function setup({ implementationStatus = "APPROVED", existingScopes = [], assignedResources = [{ id: 41, resource_id: 81, resource_type: "TOOL", resource_key: "github", configuration_json: { execution: { enabled: true, operation: "UPDATE_FILE", input: { path: "backend-new/src/modules/ai/example.js" } } } }] } = {}) {
  const calls = [];
  const approvalService = {
    async list({ requestType, page }) {
      calls.push(["list", requestType, page]);
      const records = requestType === "AETHER_IMPLEMENTATION"
        ? [{ requestId: "impl-1", requestType, status: implementationStatus, riskLevel: "HIGH", target: { id: "91", recommendationId } }]
        : existingScopes;
      return { data: page === 1 ? records : [], pagination: { totalPages: 1 } };
    },
    async submit(input, user) { calls.push(["submit", input, user]); return { requestId: "scope-1", status: "PENDING_APPROVAL", ...input }; },
  };
  const taskService = { async getIndependent({ taskId, ownerUserId }) {
    calls.push(["task", taskId, ownerUserId]);
    return { id: 91, title: "Aether improvement", description: `Recommendation: ${recommendationId}` };
  } };
  const taskResourceAssignmentService = { async list(input) { calls.push(["assignments", input]); return assignedResources; } };
  return { service: createAetherChangeScopeService({ approvalService, taskService, taskResourceAssignmentService }), calls };
}

test("submits a separate change-scope approval with exact manifest and scoped execution policy", async () => {
  const { service, calls } = setup();
  const result = await service.submit({ taskId: 91, recommendationId, scope }, actor);
  assert.equal(result.requestId, "scope-1");
  const submitted = calls.find(call => call[0] === "submit")[1];
  assert.equal(submitted.requestType, "AETHER_CHANGE_SCOPE");
  assert.equal(submitted.target.id, "91");
  assert.equal(submitted.plan.scopeManifest.affectedFiles[0].path, scope.affectedFiles[0].path);
  assert.equal(submitted.plan.scopeManifest.resources[0].access, "WRITE");
  assert.match(submitted.plan.scopeManifest.resources[0].configurationFingerprint, /^[a-f0-9]{64}$/);
  assert.equal(calls.some(call => call[0] === "assignments"), true);
  assert.equal(submitted.plan.executionPolicy.onlyListedFilesAndSteps, true);
  assert.equal(submitted.plan.executionPolicy.onlyListedResourceAssignmentsAndOperations, true);
  assert.equal(submitted.plan.executionPolicy.deploymentAuthority, "MANUAL_ADMIN_ONLY");
});

test("rejects scope submission unless implementation approval is already approved", async () => {
  const { service, calls } = setup({ implementationStatus: "PENDING_APPROVAL" });
  await assert.rejects(() => service.submit({ taskId: 91, recommendationId, scope }, actor), { code: "AETHER_IMPLEMENTATION_APPROVAL_REQUIRED", statusCode: 409 });
  assert.equal(calls.some(call => call[0] === "submit"), false);
});

test("rejects duplicate scope requests for the same implementation task", async () => {
  const { service } = setup({ existingScopes: [{ requestId: "scope-existing", status: "PENDING_APPROVAL", target: { id: "91", recommendationId } }] });
  await assert.rejects(() => service.submit({ taskId: 91, recommendationId, scope }, actor), { code: "AETHER_SCOPE_ALREADY_SUBMITTED", statusCode: 409 });
});

test("rejects traversal paths, missing evidence and incomplete manifests", async () => {
  const { service } = setup();
  await assert.rejects(() => service.submit({ taskId: 91, recommendationId, scope: { ...scope, scopeReady: false } }, actor), { code: "AETHER_SCOPE_INCOMPLETE", statusCode: 400 });
  await assert.rejects(() => service.submit({ taskId: 91, recommendationId, scope: { ...scope, affectedFiles: [{ ...scope.affectedFiles[0], path: "../secrets.env" }] } }, actor), { code: "AETHER_SCOPE_INVALID", statusCode: 400 });
  await assert.rejects(() => service.submit({ taskId: 91, recommendationId, scope: { ...scope, affectedFiles: [{ path: "src/file.js", reason: "Need change", evidence: "" }] } }, actor), { code: "AETHER_SCOPE_INVALID", statusCode: 400 });
  await assert.rejects(() => service.submit({ taskId: 91, recommendationId, scope: { ...scope, tests: [] } }, actor), { code: "AETHER_SCOPE_INVALID", statusCode: 400 });
});

test("rejects mismatched task, unauthenticated and non-admin requests", async () => {
  const { service } = setup();
  await assert.rejects(() => service.submit({ taskId: 91, recommendationId, scope }, null), { code: "UNAUTHENTICATED", statusCode: 401 });
  await assert.rejects(() => service.submit({ taskId: 91, recommendationId, scope }, { userId: 7, roleId: 2, isMasterAdmin: false }), { code: "FORBIDDEN", statusCode: 403 });
  const mismatch = createAetherChangeScopeService({
    approvalService: { async list() { return { data: [], pagination: { totalPages: 1 } }; }, async submit() { throw new Error("should not submit"); } },
    taskService: { async getIndependent() { return { id: 91, description: "unrelated task" }; } },
  });
  await assert.rejects(() => mismatch.submit({ taskId: 91, recommendationId, scope }, actor), { code: "AETHER_SCOPE_TASK_MISMATCH", statusCode: 409 });
});

test("rejects resource operations that are not enabled and exactly assigned to the task", async () => {
  const { service } = setup({ assignedResources: [{ id: 41, resource_type: "TOOL", configuration_json: { execution: { enabled: false, operation: "UPDATE_FILE", input: { path: "backend-new/src/modules/ai/example.js" } } } }] });
  await assert.rejects(() => service.submit({ taskId: 91, recommendationId, scope }, actor), { code: "AETHER_SCOPE_RESOURCE_CONFIGURATION_MISMATCH", statusCode: 409 });
});
