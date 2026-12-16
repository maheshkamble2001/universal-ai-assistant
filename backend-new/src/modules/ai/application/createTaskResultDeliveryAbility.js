const MAX_OUTPUT_CHARS = 20_000;
const SECRET_KEY = /(authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|password|secret|credential)/i;
function fail(message, code) { throw Object.assign(new Error(message), { code, statusCode: 400 }); }
function object(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${label} must be an object.`, "TASK_RESULT_DELIVERY_INPUT_INVALID");
  return value;
}
function safeText(value, label, max = 500) {
  if (value == null) return "";
  if (typeof value !== "string") fail(`${label} must be text.`, "TASK_RESULT_DELIVERY_INPUT_INVALID");
  const result = value.trim();
  if (result.length > max) fail(`${label} is too long.`, "TASK_RESULT_DELIVERY_INPUT_INVALID");
  return result;
}
function sanitize(value, depth = 0) {
  if (depth > 8) return "[nested content omitted]";
  if (value == null || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") return value.slice(0, MAX_OUTPUT_CHARS);
  if (Array.isArray(value)) return value.slice(0, 100).map(item => sanitize(item, depth + 1));
  if (typeof value === "object") {
    const output = {};
    for (const [key, item] of Object.entries(value).slice(0, 100)) {
      if (SECRET_KEY.test(key)) continue;
      output[key] = sanitize(item, depth + 1);
    }
    return output;
  }
  return String(value).slice(0, 1000);
}
function stringify(value) {
  if (typeof value === "string") return value.slice(0, MAX_OUTPUT_CHARS);
  try { return JSON.stringify(sanitize(value), null, 2).slice(0, MAX_OUTPUT_CHARS); }
  catch { return "[Output could not be formatted]"; }
}

/**
 * Prepares a truthful user-facing task report. Delivery never changes execution
 * or verification state and never persists or transmits the report itself.
 */
export function createTaskResultDeliveryAbility() {
  return Object.freeze({
    prepare({ task, execution, verification, responseLanguage = "en", outputFormat = "markdown", includeStepDetails = true } = {}) {
      object(task, "task");
      object(execution, "execution result");
      object(verification, "verification result");
      const format = safeText(outputFormat, "outputFormat", 30).toLowerCase() || "markdown";
      if (!["markdown", "text", "json"].includes(format)) fail("outputFormat must be markdown, text or json.", "TASK_RESULT_DELIVERY_FORMAT_INVALID");
      const verificationStatus = safeText(verification.status, "verification status", 40).toUpperCase();
      if (!["VERIFIED", "FAILED", "NEEDS_REVIEW"].includes(verificationStatus)) fail("A recognized verification status is required.", "TASK_RESULT_DELIVERY_VERIFICATION_INVALID");
      const executionStatus = safeText(execution.status, "execution status", 50).toUpperCase() || "UNKNOWN";
      const results = Array.isArray(execution.results) ? execution.results : [];
      const summary = execution.summary && typeof execution.summary === "object" ? execution.summary : {};
      const verified = verification.verified === true && verificationStatus === "VERIFIED";
      const status = verified ? "COMPLETED_VERIFIED"
        : verificationStatus === "FAILED" || executionStatus === "PARTIAL_OR_FAILED" ? "COMPLETED_WITH_FAILURES"
          : "COMPLETED_REQUIRES_REVIEW";
      const safeResults = results.slice(0, 20).map(item => ({
        subtaskId: safeText(item?.subtaskId, "subtask id", 80),
        status: safeText(item?.status, "subtask status", 40).toUpperCase(),
        code: safeText(item?.code, "subtask code", 100),
        ...(includeStepDetails && item?.result !== undefined ? { output: sanitize(item.result) } : {}),
      }));
      const safeCriteria = (Array.isArray(verification.criteria) ? verification.criteria : []).slice(0, 30).map(item => ({
        criterion: safeText(item?.criterion, "criterion", 1000),
        status: safeText(item?.status, "criterion status", 20).toUpperCase(),
        explanation: safeText(item?.explanation, "criterion explanation", 1000),
        evidence: Array.isArray(item?.evidence) ? item.evidence.slice(0, 10).map(value => safeText(value, "evidence", 500)) : [],
      }));
      const report = {
        task: { id: task.id ?? null, title: safeText(task.title || "Untitled task", "task title", 300) },
        status,
        executionStatus,
        verificationStatus,
        verified,
        summary: {
          stepsTotal: Number.isFinite(summary.total) ? summary.total : results.length,
          stepsSucceeded: Number.isFinite(summary.succeeded) ? summary.succeeded : results.filter(item => item?.status === "SUCCEEDED").length,
          stepsFailed: Number.isFinite(summary.failed) ? summary.failed : results.filter(item => item?.status === "FAILED").length,
          criteriaTotal: Number.isFinite(verification.summary?.criteriaTotal) ? verification.summary.criteriaTotal : safeCriteria.length,
          criteriaPassed: Number.isFinite(verification.summary?.criteriaPassed) ? verification.summary.criteriaPassed : safeCriteria.filter(item => item.status === "PASS").length,
          criteriaFailed: Number.isFinite(verification.summary?.criteriaFailed) ? verification.summary.criteriaFailed : safeCriteria.filter(item => item.status === "FAIL").length,
          criteriaUncertain: Number.isFinite(verification.summary?.criteriaUncertain) ? verification.summary.criteriaUncertain : safeCriteria.filter(item => item.status === "UNCERTAIN").length,
        },
        ...(includeStepDetails ? { steps: safeResults } : {}),
        criteria: safeCriteria,
        deliveryNote: verified
          ? "The task output passed all reported verification criteria."
          : verificationStatus === "FAILED"
            ? "The task did not pass verification. Review the reported failures before relying on this output."
            : "The task output has not been fully verified. Human review is required before treating it as complete.",
      };
      const content = format === "json" ? JSON.stringify(report, null, 2)
        : format === "text"
          ? [`Task: ${report.task.title}`, `Status: ${report.status}`, `Verification: ${report.verificationStatus}`, report.deliveryNote,
            `Steps: ${report.summary.stepsSucceeded}/${report.summary.stepsTotal} succeeded; ${report.summary.stepsFailed} failed.`,
            `Criteria: ${report.summary.criteriaPassed}/${report.summary.criteriaTotal} passed; ${report.summary.criteriaFailed} failed; ${report.summary.criteriaUncertain} uncertain.`,
            ...safeCriteria.map(item => `- [${item.status}] ${item.criterion}: ${item.explanation}`)].join("\n")
          : [
            `# ${report.task.title}`, `**Status:** ${report.status}`, `**Verification:** ${report.verificationStatus}`, report.deliveryNote,
            "## Summary", `- Steps: ${report.summary.stepsSucceeded}/${report.summary.stepsTotal} succeeded; ${report.summary.stepsFailed} failed.`,
            `- Criteria: ${report.summary.criteriaPassed}/${report.summary.criteriaTotal} passed; ${report.summary.criteriaFailed} failed; ${report.summary.criteriaUncertain} uncertain.`,
            ...(includeStepDetails ? ["## Execution steps", ...safeResults.map(item => `- ${item.subtaskId}: ${item.status}${item.code ? ` (${item.code})` : ""}${item.output !== undefined ? `\n\n${stringify(item.output)}` : ""}`)] : []),
            "## Verification", ...safeCriteria.map(item => `- [${item.status}] ${item.criterion}${item.explanation ? `: ${item.explanation}` : ""}`),
          ].join("\n\n");
      return Object.freeze({
        prepared: true,
        status,
        format,
        language: safeText(responseLanguage, "responseLanguage", 20) || "en",
        report: Object.freeze(report),
        content: content.slice(0, MAX_OUTPUT_CHARS),
        policy: Object.freeze({
          verificationStatusPreserved: true,
          secretsRedactedByKey: true,
          persisted: false,
          deliveredExternally: false,
        }),
      });
    },
  });
}
