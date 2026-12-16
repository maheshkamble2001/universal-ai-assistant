const TERMINAL_STATUSES = new Set(["SUCCEEDED", "FAILED"]);
const SECRET_KEY = /(authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|password|secret|credential)/i;

function sanitizeEvidence(value, depth = 0) {
  if (depth > 6) return "[nested result omitted]";
  if (value == null || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") return value.slice(0, 4000);
  if (Array.isArray(value)) return value.slice(0, 30).map(item => sanitizeEvidence(item, depth + 1));
  if (typeof value === "object") {
    const safe = {};
    for (const [key, item] of Object.entries(value).slice(0, 50)) {
      if (!SECRET_KEY.test(key)) safe[key] = sanitizeEvidence(item, depth + 1);
    }
    return safe;
  }
  return String(value).slice(0, 500);
}

function resourceEvidence(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 20).map((item, index) => {
    const rawStatus = String(item?.status || "").trim().toUpperCase();
    const status = rawStatus === "SUCCEEDED" ? "SUCCEEDED"
      : rawStatus === "SKIPPED" ? "SKIPPED"
        : rawStatus === "REJECTED" ? "BLOCKED" : "FAILED";
    return Object.freeze({
      subtaskId: `resource-${String(item?.assignmentId ?? index + 1).slice(0, 60)}`,
      status,
      code: String(item?.code || (status === "FAILED" ? "RESOURCE_EXECUTION_FAILED" : status === "BLOCKED" ? "RESOURCE_OPERATION_REJECTED" : status === "SKIPPED" ? "RESOURCE_EXECUTION_SKIPPED" : "")).slice(0, 100),
      result: item?.result == null ? null : sanitizeEvidence(item.result),
      resource: Object.freeze({
        assignmentId: item?.assignmentId ?? null,
        resourceType: String(item?.resourceType || "").slice(0, 60),
        resourceKey: String(item?.resourceKey || "").slice(0, 100),
        operation: String(item?.operation || "").slice(0, 80),
      }),
    });
  });
}

/**
 * Converts persisted TaskExecutionHistory into factual evidence for verification.
 * It includes actual configured resource-adapter outcomes stored in input_snapshot,
 * but never infers results for resources that were not executed.
 */
export function createExecutionEvidenceAdapter() {
  return Object.freeze({
    adapt({ execution } = {}) {
      if (!execution || typeof execution !== "object" || Array.isArray(execution)) {
        throw Object.assign(new TypeError("An execution history record is required."), {
          code: "EXECUTION_EVIDENCE_INPUT_INVALID", statusCode: 400,
        });
      }
      const sourceStatus = String(execution.status || "").trim().toUpperCase();
      if (!TERMINAL_STATUSES.has(sourceStatus)) {
        throw Object.assign(new Error("Only completed or failed execution records can be converted to evidence."), {
          code: "EXECUTION_EVIDENCE_NOT_TERMINAL", statusCode: 409,
        });
      }

      const resultText = typeof execution.result_text === "string" ? execution.result_text.trim() : "";
      const mainStatus = sourceStatus === "SUCCEEDED" && resultText ? "SUCCEEDED" : "FAILED";
      const mainCode = mainStatus === "FAILED"
        ? String(execution.error_code || (sourceStatus === "SUCCEEDED" ? "EXECUTION_RESULT_MISSING" : "TASK_EXECUTION_FAILED")).slice(0, 100)
        : "";
      const snapshot = execution.input_snapshot && typeof execution.input_snapshot === "object" && !Array.isArray(execution.input_snapshot)
        ? execution.input_snapshot : {};
      const resources = resourceEvidence(snapshot.resourceExecutionResults);
      const results = [
        Object.freeze({ subtaskId: "main-ai-execution", status: mainStatus, code: mainCode, result: resultText || null }),
        ...resources,
      ];
      const hasResourceFailures = resources.some(item => item.status !== "SUCCEEDED");
      const status = mainStatus === "SUCCEEDED" && !hasResourceFailures ? "SUCCEEDED" : "FAILED";

      return Object.freeze({
        sourceExecutionId: execution.id ?? null,
        status,
        results: Object.freeze(results),
        evidenceSummary: Object.freeze({
          source: "TASK_EXECUTION_HISTORY",
          sourceStatus,
          hasResultText: Boolean(resultText),
          resultCharacters: resultText.length,
          resourceResultsTotal: resources.length,
          resourceResultsSucceeded: resources.filter(item => item.status === "SUCCEEDED").length,
          resourceResultsNotSuccessful: resources.filter(item => item.status !== "SUCCEEDED").length,
          externalResourceEvidenceIncluded: resources.length > 0,
          inferredSubtaskResults: false,
        }),
        policy: Object.freeze({
          usesPersistedExecutionStatus: true,
          usesPersistedResultTextOnlyForMainAI: true,
          usesPersistedResourceAdapterResultsOnly: true,
          sensitiveResourceResultKeysRedacted: true,
          inventsEvidence: false,
          claimsUnexecutedExternalActions: false,
        }),
      });
    },
  });
}
