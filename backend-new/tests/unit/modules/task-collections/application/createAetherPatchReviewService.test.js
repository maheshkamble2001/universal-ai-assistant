import test from "node:test";
import assert from "node:assert/strict";
import { createAetherPatchReviewService } from "../../../../../src/modules/task-collections/application/createAetherPatchReviewService.js";
const actor = { userId: 1, roleId: 1, isMasterAdmin: true };
const recommendationId = "ability-13-failure-rate";
const patch = [
  "diff --git a/backend-new/src/example.js b/backend-new/src/example.js",
  "index 1111111..2222222 100644",
  "--- a/backend-new/src/example.js",
  "+++ b/backend-new/src/example.js",
  "@@ -1,1 +1,2 @@",
  "-const oldValue = true;",
  "+const oldValue = false;",
  "+export default oldValue;",
].join("\n");
function setup({ scopeStatus = "APPROVED", resultText = patch, taskId = 91, historyStatus = "SUCCEEDED" } = {}) {
  const approvalCalls = [];
  const createdRequests = [];
  const approvalService = {
    async submit(input) {
      approvalCalls.push(input);
      const request = { ...input, requestId: "patch-review-" + approvalCalls.length, status: "PENDING_APPROVAL" };
      createdRequests.push(request);
      return request;
    },
    async list({ requestType }) {
      const target = { id: String(taskId), recommendationId };
      if (requestType === "AETHER_IMPLEMENTATION") return { data: [{ requestId: "impl-1", status: "APPROVED", target }], pagination: { totalPages: 1 } };
      if (requestType === "AETHER_CHANGE_SCOPE") return { data: [{ requestId: "scope-1", status: scopeStatus, target, plan: { scopeManifest: { affectedFiles: [{ path: "backend-new/src/example.js" }], resources: [], tests: ["npm test"], acceptanceCriteria: ["Expected behavior is preserved"], implementationSteps: ["Update the example"], rollbackSteps: ["Restore the previous file"], postChangeVerification: ["Run npm test"] } } }], pagination: { totalPages: 1 } };
      return { data: createdRequests.filter(item => item.requestType === requestType), pagination: { totalPages: createdRequests.filter(item => item.requestType === requestType).length } };
    },
  };
  const taskService = { async getIndependent() { return { id: taskId, description: "Recommendation: " + recommendationId }; } };
  const taskExecutionService = { async getHistory() { return { id: 333, task_id: taskId, status: historyStatus, result_text: resultText }; } };
  return { service: createAetherPatchReviewService({ approvalService, taskService, taskExecutionService }), approvalCalls, createdRequests };
}
test("returns an Admin review patch only from a successful execution and approved scope", async () => {
  const { service, approvalCalls } = setup();
  const result = await service.review({ taskId: 91, recommendationId, executionId: 333 }, actor);
  assert.equal(result.status, "READY_FOR_ADMIN_REVIEW");
  assert.deepEqual(result.files, [{ path: "backend-new/src/example.js", operation: "UPDATE" }]);
  assert.equal(result.checks.repositoryModified, false);
  assert.equal(result.checks.commitCreated, false);
  assert.match(result.patch, /const oldValue = false/);
  assert.equal(result.patchApprovalRequestId, "patch-review-1");
  assert.equal(result.patchApprovalStatus, "PENDING_APPROVAL");
  assert.equal(approvalCalls[0].requestType, "AETHER_PATCH_REVIEW");
  assert.equal(approvalCalls[0].plan.validationEvidence.automatedTests, "NOT_EXECUTED_BY_PATCH_REVIEW");
  assert.deepEqual(approvalCalls[0].plan.requiredTests, ["npm test"]);
  assert.equal(approvalCalls[0].plan.safety.repositoryModified, false);
});
test("blocks patch review until scope is approved", async () => {
  const { service } = setup({ scopeStatus: "PENDING_APPROVAL" });
  await assert.rejects(() => service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_CHANGE_SCOPE_APPROVAL_REQUIRED", statusCode: 409 });
});
test("blocks history not owned by task or not successful", async () => {
  const wrongTask = setup({ taskId: 92 });
  await assert.rejects(() => wrongTask.service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_PATCH_TASK_MISMATCH", statusCode: 409 });
  const failed = setup({ historyStatus: "FAILED" });
  await assert.rejects(() => failed.service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_PATCH_EXECUTION_INVALID", statusCode: 409 });
});
test("rejects files outside approved scope and unsafe path traversal", async () => {
  const outside = setup({ resultText: patch.replaceAll("backend-new/src/example.js", "backend-new/src/other.js") });
  await assert.rejects(() => outside.service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_PATCH_OUT_OF_SCOPE", statusCode: 403 });
  const traversal = setup({ resultText: patch.replaceAll("backend-new/src/example.js", "../secrets.env") });
  await assert.rejects(() => traversal.service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_PATCH_PATH_INVALID", statusCode: 400 });
});
test("rejects deletion, binary and malformed diffs", async () => {
  const deletion = setup({ resultText: patch.replace("+++ b/backend-new/src/example.js", "+++ /dev/null") });
  await assert.rejects(() => deletion.service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_PATCH_OPERATION_UNSUPPORTED", statusCode: 400 });
  const binary = setup({ resultText: "diff --git a/backend-new/src/example.js b/backend-new/src/example.js\nGIT binary patch" });
  await assert.rejects(() => binary.service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_PATCH_OPERATION_UNSUPPORTED", statusCode: 400 });
  const malformed = setup({ resultText: "not a diff" });
  await assert.rejects(() => malformed.service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_PATCH_FORMAT_INVALID", statusCode: 400 });
});
test("requires Master Admin", async () => {
  const { service } = setup();
  await assert.rejects(() => service.review({ taskId: 91, recommendationId, executionId: 333 }, { userId: 2, roleId: 2, isMasterAdmin: false }), { code: "FORBIDDEN", statusCode: 403 });
});

test("rejects incomplete approved-file coverage and non-canonical diff path prefixes", async () => {
  const taskService = { async getIndependent() { return { id: 91, description: "Recommendation: " + recommendationId }; } };
  const approvalService = {
    async submit() { return { requestId: "x", status: "PENDING_APPROVAL" }; },
    async list({ requestType }) {
      const target = { id: "91", recommendationId };
      if (requestType === "AETHER_IMPLEMENTATION") return { data: [{ requestId: "i", status: "APPROVED", target }], pagination: { totalPages: 1 } };
      return { data: [{ requestId: "s", status: "APPROVED", target, plan: { scopeManifest: {
        affectedFiles: [{ path: "backend-new/src/example.js" }, { path: "backend-new/src/second.js" }],
        resources: [], tests: ["npm test"], acceptanceCriteria: ["Both files updated"],
      } } }], pagination: { totalPages: 1 } };
    },
  };
  const taskExecutionService = { async getHistory() { return { id: 333, task_id: 91, status: "SUCCEEDED", result_text: patch }; } };
  const service = createAetherPatchReviewService({ approvalService, taskService, taskExecutionService });
  await assert.rejects(() => service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_PATCH_INCOMPLETE_SCOPE", statusCode: 409 });
  const invalidPrefix = setup({ resultText: patch.replace("+++ b/backend-new/src/example.js", "+++ backend-new/src/example.js") });
  await assert.rejects(() => invalidPrefix.service.review({ taskId: 91, recommendationId, executionId: 333 }, actor), { code: "AETHER_PATCH_FORMAT_INVALID", statusCode: 400 });
});

test("records bounded Admin self-reported test evidence against exact approved command and patch hash", async () => {
  const { service, createdRequests } = setup();
  const patchReview = await service.review({ taskId: 91, recommendationId, executionId: 333 }, actor);
  const evidence = await service.recordTestEvidence({
    taskId: 91, recommendationId, executionId: 333, patchHash: patchReview.patchHash,
    command: "npm test", outcome: "PASS", evidenceSummary: "All relevant unit tests passed locally.",
  }, actor);
  assert.equal(evidence.outcome, "PASS");
  assert.equal(evidence.evidenceType, "ADMIN_SELF_REPORTED");
  assert.equal(evidence.independentlyVerified, false);
  const request = createdRequests.find(item => item.requestType === "AETHER_TEST_EVIDENCE");
  assert.equal(request.plan.patchHash, patchReview.patchHash);
  assert.equal(request.plan.command, "npm test");
  assert.equal(request.plan.independentlyVerified, false);
  await assert.rejects(() => service.recordTestEvidence({
    taskId: 91, recommendationId, executionId: 333, patchHash: patchReview.patchHash,
    command: "npm test -- --force", outcome: "PASS", evidenceSummary: "Tests passed.",
  }, actor), { code: "AETHER_TEST_COMMAND_OUT_OF_SCOPE", statusCode: 403 });
  await assert.rejects(() => service.recordTestEvidence({
    taskId: 91, recommendationId, executionId: 333, patchHash: patchReview.patchHash,
    command: "npm test", outcome: "PASS", evidenceSummary: "Duplicate submission.",
  }, actor), { code: "AETHER_TEST_EVIDENCE_DUPLICATE", statusCode: 409 });
});

test("builds manual application bundle only after patch and every required test evidence are approved", async () => {
  const { service, createdRequests } = setup();
  const reviewed = await service.review({ taskId: 91, recommendationId, executionId: 333 }, actor);
  await assert.rejects(() => service.getFinalizationBundle({ taskId: 91, recommendationId, executionId: 333 }, actor), {
    code: "AETHER_PATCH_APPROVAL_REQUIRED", statusCode: 409,
  });
  const evidence = await service.recordTestEvidence({
    taskId: 91, recommendationId, executionId: 333, patchHash: reviewed.patchHash,
    command: "npm test", outcome: "PASS", evidenceSummary: "All targeted tests passed in the local development environment.",
  }, actor);
  createdRequests[0].status = "APPROVED";
  createdRequests[1].status = "APPROVED";
  const bundle = await service.getFinalizationBundle({ taskId: 91, recommendationId, executionId: 333 }, actor);
  assert.equal(bundle.status, "READY_FOR_MANUAL_APPLICATION");
  assert.equal(bundle.patchHash, reviewed.patchHash);
  assert.deepEqual(bundle.requiredTests, ["npm test"]);
  assert.equal(bundle.approvedTestEvidence[0].requestId, evidence.requestId);
  assert.deepEqual(bundle.rollbackSteps, ["Restore the previous file"]);
  assert.equal(bundle.safety.patchApplied, false);
  assert.equal(bundle.safety.deploymentPerformed, false);
  assert.ok(bundle.manualApplicationChecklist.length >= 5);
});
test("blocks finalization when a required PASS evidence request is not approved", async () => {
  const { service, createdRequests } = setup();
  const reviewed = await service.review({ taskId: 91, recommendationId, executionId: 333 }, actor);
  await service.recordTestEvidence({
    taskId: 91, recommendationId, executionId: 333, patchHash: reviewed.patchHash,
    command: "npm test", outcome: "PASS", evidenceSummary: "Reported passing.",
  }, actor);
  createdRequests[0].status = "APPROVED";
  await assert.rejects(() => service.getFinalizationBundle({ taskId: 91, recommendationId, executionId: 333 }, actor), {
    code: "AETHER_TEST_EVIDENCE_REQUIRED", statusCode: 409,
  });
});
