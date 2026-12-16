const TERMINAL_STATUSES = new Set(["SUCCEEDED", "FAILED"]);

/**
 * Converts the existing persisted TaskExecutionHistory shape into the
 * structured evidence contract consumed by Execution Verification.
 *
 * This adapter is intentionally conservative: it exposes only the actual
 * Main AI result text and execution status. It does not infer subtask success,
 * invent tool evidence, or claim external actions were completed.
 */
export function createExecutionEvidenceAdapter() {
  return Object.freeze({
    adapt({ execution } = {}) {
      if (!execution || typeof execution !== "object" || Array.isArray(execution)) {
        throw Object.assign(new TypeError("An execution history record is required."), {
          code: "EXECUTION_EVIDENCE_INPUT_INVALID",
          statusCode: 400,
        });
      }

      const sourceStatus = String(execution.status || "").trim().toUpperCase();
      if (!TERMINAL_STATUSES.has(sourceStatus)) {
        throw Object.assign(new Error("Only completed or failed execution records can be converted to evidence."), {
          code: "EXECUTION_EVIDENCE_NOT_TERMINAL",
          statusCode: 409,
        });
      }

      const resultText = typeof execution.result_text === "string"
        ? execution.result_text.trim()
        : "";
      const status = sourceStatus === "SUCCEEDED" && resultText
        ? "SUCCEEDED"
        : "FAILED";
      const code = status === "FAILED"
        ? String(execution.error_code || (sourceStatus === "SUCCEEDED" ? "EXECUTION_RESULT_MISSING" : "TASK_EXECUTION_FAILED")).slice(0, 100)
        : "";

      return Object.freeze({
        sourceExecutionId: execution.id ?? null,
        status: status === "SUCCEEDED" ? "SUCCEEDED" : "FAILED",
        results: Object.freeze([Object.freeze({
          subtaskId: "main-ai-execution",
          status,
          code,
          result: resultText || null,
        })]),
        evidenceSummary: Object.freeze({
          source: "TASK_EXECUTION_HISTORY",
          sourceStatus,
          hasResultText: Boolean(resultText),
          resultCharacters: resultText.length,
          externalResourceEvidenceIncluded: false,
          inferredSubtaskResults: false,
        }),
        policy: Object.freeze({
          usesPersistedExecutionStatus: true,
          usesPersistedResultTextOnly: true,
          inventsEvidence: false,
          claimsExternalActions: false,
        }),
      });
    },
  });
}
