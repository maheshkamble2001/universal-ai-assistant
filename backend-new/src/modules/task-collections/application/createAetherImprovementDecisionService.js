import { requireMasterAdmin } from "../../authorization/domain/rolePolicy.js";
function fail(message, code, statusCode) {
  throw Object.assign(new Error(message), { code, statusCode });
}
const DECISIONS = new Set(["ACCEPT", "REJECT", "DEFER"]);
const RISK_BY_PRIORITY = { HIGH: "HIGH", MEDIUM: "MEDIUM", LOW: "LOW" };

export function createAetherImprovementDecisionService({
  recommendationService,
  approvalService,
  taskService,
} = {}) {
  if (!recommendationService || typeof recommendationService.generate !== "function") {
    throw new TypeError("Aether recommendation service is required.");
  }
  if (!approvalService || typeof approvalService.submit !== "function" || typeof approvalService.decide !== "function" || typeof approvalService.defer !== "function") {
    throw new TypeError("Approval service with submit, decide and defer operations is required.");
  }
  if (!taskService || typeof taskService.createIndependent !== "function") {
    throw new TypeError("Task service is required to create approved implementation tasks.");
  }

  return Object.freeze({
    async decide({ recommendationId, decision, days = 30, reason = "" } = {}, actor) {
      if (!actor || !Number.isSafeInteger(Number(actor.userId)) || Number(actor.userId) < 1) {
        fail("Authentication is required.", "UNAUTHENTICATED", 401);
      }
      if (!requireMasterAdmin(actor)) fail("Master Admin privileges are required.", "FORBIDDEN", 403);
      if (!DECISIONS.has(decision)) fail("decision must be ACCEPT, REJECT or DEFER.", "VALIDATION_ERROR", 400);
      if (typeof recommendationId !== "string" || !/^ability-\d+-(failure-rate|quality-rejections|retry-rate|dependency-blocks|input-clarity)$/.test(recommendationId)) {
        fail("A valid Aether recommendation ID is required.", "VALIDATION_ERROR", 400);
      }
      if (typeof reason !== "string" || reason.length > 2000) fail("reason must be a string of at most 2000 characters.", "VALIDATION_ERROR", 400);

      const current = await recommendationService.generate({ days });
      const item = (current.recommendations || []).find(candidate => candidate.id === recommendationId);
      if (!item) fail("This recommendation is no longer active for the selected time window. Refresh recommendations and try again.", "AETHER_RECOMMENDATION_STALE", 409);

      const approval = await approvalService.submit({
        requestType: "AETHER_IMPROVEMENT",
        target: {
          type: "AETHER_ABILITY_IMPROVEMENT",
          id: item.id,
          title: item.issue,
          abilityId: item.abilityId,
          abilityName: item.abilityName,
        },
        action: {
          type: "CREATE_IMPLEMENTATION_TASK",
          title: `Aether improvement: ${item.issue}`,
          description: item.proposedChange,
        },
        plan: {
          recommendationId: item.id,
          windowDays: current.windowDays,
          evidence: item.evidence,
          proposedChange: item.proposedChange,
          validationPlan: item.validationPlan,
          risk: item.risk,
          confidence: item.confidence,
          implementationRequiresManualReview: true,
        },
        planVersion: 1,
        riskLevel: RISK_BY_PRIORITY[item.priority] || "MEDIUM",
        requiredPermissions: ["TASK_CREATE"],
        expiresInMinutes: 1440,
      }, actor);

      if (decision === "DEFER") {
        const deferred = await approvalService.defer(approval.requestId, reason, actor);
        return { decision, approvalRequest: deferred, implementationTask: null };
      }

      const decided = await approvalService.decide(approval.requestId, {
        decision: decision === "ACCEPT" ? "APPROVE" : "REJECT",
        reason,
      }, actor);

      if (decision === "REJECT") {
        return { decision, approvalRequest: decided, implementationTask: null };
      }

      try {
        const implementationTask = await taskService.createIndependent({
          ownerUserId: actor.userId,
          input: {
            title: `Aether improvement: ${item.issue}`.slice(0, 200),
            description: [
              `Recommendation: ${item.id}`,
              `Ability: ${item.abilityName} (ID ${item.abilityId})`,
              `Evidence: ${JSON.stringify(item.evidence)}`,
              `Proposed change: ${item.proposedChange}`,
              `Validation plan:\n${item.validationPlan.map((step, index) => `${index + 1}. ${step}`).join("\n")}`,
              `Risk: ${item.risk}; confidence: ${item.confidence}.`,
              "This task is an implementation proposal. Review scope and tests before changing production code. Deployment remains manual.",
              reason.trim() ? `Admin note: ${reason.trim()}` : "",
              `Approval request: ${approval.requestId}`,
            ].filter(Boolean).join("\n\n").slice(0, 10000),
            status: "TODO",
            priority: item.priority === "HIGH" ? "HIGH" : item.priority === "MEDIUM" ? "NORMAL" : "LOW",
            source: "AI",
          },
        });
        const implementationApproval = await approvalService.submit({
          requestType: "AETHER_IMPLEMENTATION",
          target: {
            type: "AETHER_IMPLEMENTATION_TASK",
            id: String(implementationTask.id),
            title: implementationTask.title || `Aether improvement: ${item.issue}`,
            recommendationId: item.id,
            abilityId: item.abilityId,
          },
          action: {
            type: "AUTHORIZE_IMPLEMENTATION_EXECUTION",
            title: "Authorize implementation execution",
            description: "Review task scope, affected files, assigned resources and validation plan before allowing AI execution.",
          },
          plan: {
            recommendationId: item.id,
            implementationTaskId: implementationTask.id,
            proposedChange: item.proposedChange,
            evidence: item.evidence,
            validationPlan: item.validationPlan,
            risk: item.risk,
            confidence: item.confidence,
            deploymentAuthority: "MANUAL_ADMIN_ONLY",
          },
          planVersion: 1,
          riskLevel: RISK_BY_PRIORITY[item.priority] || "MEDIUM",
          requiredPermissions: ["TASK_EXECUTE"],
          expiresInMinutes: 1440,
        }, actor);
        return { decision, approvalRequest: decided, implementationTask, implementationApproval };
      } catch (error) {
        throw Object.assign(new Error("The recommendation was approved, but its implementation task could not be created. Keep the approval request ID and retry task creation manually."), {
          code: "AETHER_IMPLEMENTATION_TASK_CREATE_FAILED",
          statusCode: 500,
          approvalRequestId: approval.requestId,
          cause: error,
        });
      }
    },
  });
}
