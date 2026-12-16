const MAX_CRITERIA = 30;
const MAX_EVIDENCE = 20;
const STATUSES = new Set(["PASS", "FAIL", "UNCERTAIN"]);
function problem(message, code, statusCode = 400) { throw Object.assign(new Error(message), { code, statusCode }); }
function object(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) problem(`${label} must be an object.`, "EXECUTION_VERIFICATION_INPUT_INVALID");
  return value;
}
function string(value, label, max = 1200, required = false) {
  if (value == null) {
    if (required) problem(`${label} is required.`, "EXECUTION_VERIFICATION_INPUT_INVALID");
    return "";
  }
  if (typeof value !== "string") problem(`${label} must be text.`, "EXECUTION_VERIFICATION_INPUT_INVALID");
  const result = value.trim();
  if (required && !result) problem(`${label} is required.`, "EXECUTION_VERIFICATION_INPUT_INVALID");
  if (result.length > max) problem(`${label} is too long.`, "EXECUTION_VERIFICATION_INPUT_INVALID");
  return result;
}
function criteriaList(task, plan) {
  const candidates = [
    ...(Array.isArray(task.successCriteria) ? task.successCriteria : []),
    ...(Array.isArray(plan.completionChecks) ? plan.completionChecks : []),
  ];
  const unique = [...new Set(candidates.map(item => typeof item === "string" ? item.trim() : "").filter(Boolean))];
  if (unique.length > MAX_CRITERIA) problem("Too many completion criteria.", "EXECUTION_VERIFICATION_INPUT_INVALID");
  return unique.map((criterion, index) => ({ id: `criterion-${index + 1}`, criterion }));
}
function parseExecution(execution) {
  if (!Array.isArray(execution.results) || execution.results.length > 20) problem("Execution results are invalid.", "EXECUTION_VERIFICATION_INPUT_INVALID");
  const results = execution.results.map(item => {
    object(item, "execution result");
    const status = string(item.status, "execution result status", 30, true).toUpperCase();
    if (!["SUCCEEDED", "FAILED", "BLOCKED", "SKIPPED"].includes(status)) problem("Execution result status is invalid.", "EXECUTION_VERIFICATION_INPUT_INVALID");
    return { subtaskId: string(item.subtaskId, "subtask id", 40, true), status, code: string(item.code, "execution result code", 100), verification: item.verification || null, result: item.result ?? null };
  });
  return results;
}
function safeEvaluation(value, criteria) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Array.isArray(value.criteria)) {
    problem("Verifier returned an invalid evaluation.", "EXECUTION_VERIFICATION_RESPONSE_INVALID", 502);
  }
  const byId = new Map(value.criteria.map(item => [item?.id, item]));
  if (byId.size !== criteria.length || criteria.some(item => !byId.has(item.id))) {
    problem("Verifier must evaluate every criterion exactly once.", "EXECUTION_VERIFICATION_RESPONSE_INVALID", 502);
  }
  const evaluated = criteria.map(item => {
    const result = byId.get(item.id);
    const status = string(result.status, "criterion status", 20, true).toUpperCase();
    if (!STATUSES.has(status)) problem("Criterion status must be PASS, FAIL or UNCERTAIN.", "EXECUTION_VERIFICATION_RESPONSE_INVALID", 502);
    return Object.freeze({
      id: item.id, criterion: item.criterion, status,
      explanation: string(result.explanation, "criterion explanation", 1000),
      evidence: Object.freeze((Array.isArray(result.evidence) ? result.evidence : []).slice(0, MAX_EVIDENCE).map(entry => string(entry, "criterion evidence", 500))),
    });
  });
  return evaluated;
}

/**
 * Evaluates execution evidence against task acceptance criteria. It never
 * performs the task or fabricates evidence; an evaluator must be injected.
 */
export function createExecutionVerificationAbility({ evaluateCriteria } = {}) {
  if (typeof evaluateCriteria !== "function") throw new TypeError("An execution criteria evaluator is required.");
  return Object.freeze({
    async verify({ task, plan, execution, context = {}, requestId = null, onProgress = null } = {}) {
      object(task, "task");
      object(plan, "execution plan");
      object(execution, "execution result");
      const criteria = criteriaList(task, plan);
      if (!criteria.length) problem("At least one task success criterion or plan completion check is required.", "EXECUTION_VERIFICATION_CRITERIA_REQUIRED");
      const results = parseExecution(execution);
      const failedSteps = results.filter(item => item.status !== "SUCCEEDED");
      const failedVerificationSteps = results.filter(item => item.verification && item.verification.status !== "NOT_CONFIGURED" && item.verification.verified !== true);
      const report = async (progress, stage) => { try { await onProgress?.({ progress, stage }); } catch { /* Progress telemetry is non-critical. */ } };
      await report(10, "Preparing execution evidence");
      let evaluated = [];
      let evaluatorError = null;
      try {
        const response = await evaluateCriteria({
          task: { id: task.id ?? null, title: string(task.title, "task title", 300), description: string(task.description, "task description", 4000) },
          criteria,
          executionResults: results.map(item => ({
            subtaskId: item.subtaskId, status: item.status, code: item.code,
            result: item.result, stepVerification: item.verification,
          })),
          context, requestId,
        });
        evaluated = safeEvaluation(response, criteria);
      } catch (error) {
        if (error?.code === "EXECUTION_VERIFICATION_RESPONSE_INVALID") throw error;
        evaluatorError = string(error?.code || "CRITERIA_EVALUATOR_FAILED", "evaluator error code", 100);
      }
      await report(80, "Evaluating acceptance criteria");
      const passed = evaluated.filter(item => item.status === "PASS").length;
      const failed = evaluated.filter(item => item.status === "FAIL").length;
      const uncertain = criteria.length - passed - failed;
      const complete = failedSteps.length === 0 && failedVerificationSteps.length === 0
        && evaluated.length === criteria.length && passed === criteria.length && !evaluatorError;
      const status = complete ? "VERIFIED"
        : failedSteps.length || failedVerificationSteps.length || failed ? "FAILED"
          : "NEEDS_REVIEW";
      await report(100, "Execution verification complete");
      return Object.freeze({
        verified: complete,
        status,
        summary: Object.freeze({
          criteriaTotal: criteria.length, criteriaPassed: passed,
          criteriaFailed: failed, criteriaUncertain: uncertain,
          executionStepsTotal: results.length, executionStepsFailed: failedSteps.length,
          executionStepsNotSuccessful: failedSteps.length,
        }),
        criteria: Object.freeze(evaluated),
        executionIssues: Object.freeze(failedSteps.map(item => Object.freeze({
          subtaskId: item.subtaskId, status: item.status, code: item.code,
        }))),
        evaluatorError,
        policy: Object.freeze({
          evaluatorRequired: true,
          executionEvidenceRequired: true,
          unsuccessfulStepsPreventVerification: true,
          evaluatorMayNotInventEvidence: true,
          externalActionsPerformedByVerifier: false,
          taskRecordsMutated: false,
        }),
      });
    },
  });
}
