import test from "node:test";
import assert from "node:assert/strict";
import { createAetherImprovementDecisionService } from "../../../../../src/modules/task-collections/application/createAetherImprovementDecisionService.js";

const recommendation = {
  id: "ability-13-failure-rate",
  abilityId: 13,
  abilityName: "Problem Solving",
  priority: "HIGH",
  issue: "Ability failure rate is elevated.",
  evidence: [{ metric: "failureRatePercent", value: 40 }],
  proposedChange: "Review failure causes.",
  validationPlan: ["Add a regression test.", "Run integration tests."],
  risk: "MEDIUM",
  confidence: "HIGH",
  requiresHumanApproval: true,
  automaticChangeAllowed: false,
};
const actor = { userId: 1, isMasterAdmin: true, roleId: 1 };
function setup() {
  const calls = [];
  const recommendationService = { async generate({ days }) { calls.push(["generate", days]); return { windowDays: days, recommendations: [recommendation] }; } };
  const approvalService = {
    async submit(input, user) { calls.push(["submit", input, user]); return { requestId: "approval-1", status: "PENDING_APPROVAL" }; },
    async decide(id, input, user) { calls.push(["decide", id, input, user]); return { requestId: id, status: input.decision === "APPROVE" ? "APPROVED" : "REJECTED" }; },
    async defer(id, reason, user) { calls.push(["defer", id, reason, user]); return { requestId: id, status: "PENDING_APPROVAL" }; },
  };
  const taskService = { async createIndependent(input) { calls.push(["createTask", input]); return { id: 91, ...input.input }; } };
  return { service: createAetherImprovementDecisionService({ recommendationService, approvalService, taskService }), calls };
}

test("accept records approval and creates an independent AI implementation task", async () => {
  const { service, calls } = setup();
  const result = await service.decide({ recommendationId: recommendation.id, decision: "ACCEPT", days: 30, reason: "Proceed with tests." }, actor);
  assert.equal(result.approvalRequest.status, "APPROVED");
  assert.equal(result.implementationTask.id, 91);
  assert.equal(calls.find(call => call[0] === "submit")[1].requestType, "AETHER_IMPROVEMENT");
  assert.equal(calls.find(call => call[0] === "decide")[2].decision, "APPROVE");
  assert.equal(calls.find(call => call[0] === "createTask")[1].input.source, "AI");
  const implementationApproval = calls.filter(call => call[0] === "submit")[1][1];
  assert.equal(implementationApproval.requestType, "AETHER_IMPLEMENTATION");
  assert.equal(implementationApproval.target.id, "91");
  assert.equal(result.implementationApproval.status, "PENDING_APPROVAL");
  const implementationPlan = calls.filter(call => call[0] === "submit")[1][1].plan;
  assert.equal(implementationPlan.changeControl.phase, "SCOPE_DISCOVERY_ONLY");
  assert.equal(implementationPlan.changeControl.affectedFiles.length, 0);
  assert.equal(implementationPlan.changeControl.repositoryInspectionRequired, true);
  assert.equal(implementationPlan.changeControl.nextApprovalRequired, "AETHER_CHANGE_SCOPE");
  assert.ok(implementationPlan.changeControl.forbiddenBeforeScopeApproval.includes("Code, prompt, configuration, database or permission changes"));
  const taskDescription = calls.find(call => call[0] === "createTask")[1].input.description;
  assert.match(taskDescription, /PHASE 1 — SCOPE DISCOVERY ONLY/);
  assert.match(taskDescription, /Do not edit files/);
});

test("reject records a rejected approval and does not create a task", async () => {
  const { service, calls } = setup();
  const result = await service.decide({ recommendationId: recommendation.id, decision: "REJECT" }, actor);
  assert.equal(result.approvalRequest.status, "REJECTED");
  assert.equal(result.implementationTask, null);
  assert.equal(calls.some(call => call[0] === "createTask"), false);
});

test("defer leaves the approval pending and does not create a task", async () => {
  const { service, calls } = setup();
  const result = await service.decide({ recommendationId: recommendation.id, decision: "DEFER", reason: "Review next week." }, actor);
  assert.equal(result.approvalRequest.status, "PENDING_APPROVAL");
  assert.equal(result.implementationTask, null);
  assert.equal(calls.some(call => call[0] === "defer"), true);
  assert.equal(calls.some(call => call[0] === "createTask"), false);
});

test("rejects stale recommendation IDs and invalid decisions without side effects", async () => {
  const { service, calls } = setup();
  await assert.rejects(() => service.decide({ recommendationId: "ability-14-failure-rate", decision: "ACCEPT" }, actor), { code: "AETHER_RECOMMENDATION_STALE", statusCode: 409 });
  await assert.rejects(() => service.decide({ recommendationId: recommendation.id, decision: "AUTO_ACCEPT" }, actor), { code: "VALIDATION_ERROR", statusCode: 400 });
  assert.equal(calls.some(call => call[0] === "submit"), false);
});

test("requires authenticated admin identity and surfaces task creation failure with approval ID", async () => {
  const { service } = setup();
  await assert.rejects(() => service.decide({ recommendationId: recommendation.id, decision: "ACCEPT" }, null), { code: "UNAUTHENTICATED" });
  const failing = createAetherImprovementDecisionService({
    recommendationService: { async generate() { return { windowDays: 30, recommendations: [recommendation] }; } },
    approvalService: {
      async submit() { return { requestId: "approval-failed" }; },
      async decide() { return { requestId: "approval-failed", status: "APPROVED" }; },
      async defer() { return {}; },
    },
    taskService: { async createIndependent() { throw new Error("DB unavailable"); } },
  });
  await assert.rejects(() => failing.decide({ recommendationId: recommendation.id, decision: "ACCEPT" }, actor), error => error.code === "AETHER_IMPLEMENTATION_TASK_CREATE_FAILED" && error.approvalRequestId === "approval-failed");
});

test("rejects regular users even when they have an authenticated identity", async () => {
  const { service, calls } = setup();
  await assert.rejects(() => service.decide({ recommendationId: recommendation.id, decision: "ACCEPT" }, { userId: 7, roleId: 2, isMasterAdmin: false }), { code: "FORBIDDEN", statusCode: 403 });
  assert.equal(calls.some(call => call[0] === "submit"), false);
});
