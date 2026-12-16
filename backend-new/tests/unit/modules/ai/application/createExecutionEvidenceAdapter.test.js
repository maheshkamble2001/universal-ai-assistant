import test from "node:test";
import assert from "node:assert/strict";
import { createExecutionEvidenceAdapter } from "../../../../../src/modules/ai/application/createExecutionEvidenceAdapter.js";

test("adapts a successful persisted execution without inventing subtask evidence", () => {
  const adapter = createExecutionEvidenceAdapter();
  const result = adapter.adapt({
    execution: { id: 44, status: "SUCCEEDED", result_text: "Report drafted.", input_snapshot: { resourceExecutionResults: [{ status: "SUCCEEDED" }] } },
  });

  assert.equal(result.sourceExecutionId, 44);
  assert.equal(result.status, "SUCCEEDED");
  assert.deepEqual(result.results, [{
    subtaskId: "main-ai-execution",
    status: "SUCCEEDED",
    code: "",
    result: "Report drafted.",
  }]);
  assert.equal(result.evidenceSummary.externalResourceEvidenceIncluded, false);
  assert.equal(result.evidenceSummary.inferredSubtaskResults, false);
  assert.equal(result.policy.inventsEvidence, false);
});

test("does not mark a successful record without result text as successful evidence", () => {
  const result = createExecutionEvidenceAdapter().adapt({
    execution: { id: 45, status: "SUCCEEDED", result_text: "   " },
  });
  assert.equal(result.status, "FAILED");
  assert.equal(result.results[0].status, "FAILED");
  assert.equal(result.results[0].code, "EXECUTION_RESULT_MISSING");
});

test("preserves failed execution status and error code", () => {
  const result = createExecutionEvidenceAdapter().adapt({
    execution: { id: 46, status: "FAILED", error_code: "PROVIDER_TIMEOUT", result_text: "" },
  });
  assert.equal(result.status, "FAILED");
  assert.equal(result.results[0].code, "PROVIDER_TIMEOUT");
});

test("rejects running and unknown execution records", () => {
  const adapter = createExecutionEvidenceAdapter();
  assert.throws(
    () => adapter.adapt({ execution: { id: 47, status: "RUNNING", result_text: "" } }),
    error => error.code === "EXECUTION_EVIDENCE_NOT_TERMINAL" && error.statusCode === 409,
  );
  assert.throws(
    () => adapter.adapt({ execution: null }),
    error => error.code === "EXECUTION_EVIDENCE_INPUT_INVALID",
  );
});
