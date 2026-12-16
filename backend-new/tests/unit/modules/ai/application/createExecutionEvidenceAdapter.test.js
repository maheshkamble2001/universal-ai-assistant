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


test("includes only actual persisted resource adapter outcomes", () => {
  const result = createExecutionEvidenceAdapter().adapt({
    execution: {
      id: 48,
      status: "SUCCEEDED",
      result_text: "Fetched the requested document.",
      input_snapshot: {
        resourceExecutionResults: [
          { assignmentId: 7, resourceType: "TOOL", resourceKey: "github", operation: "GET_FILE", status: "SUCCEEDED", result: { path: "README.md", content: "Document text", access_token: "must-not-leak" } },
          { assignmentId: 8, resourceType: "API", resourceKey: "catalog", operation: "LOOKUP", status: "FAILED", code: "UPSTREAM_TIMEOUT" },
        ],
      },
    },
  });

  assert.equal(result.status, "FAILED");
  assert.equal(result.results.length, 3);
  assert.equal(result.results[1].subtaskId, "resource-7");
  assert.equal(result.results[1].status, "SUCCEEDED");
  assert.equal(result.results[1].result.access_token, undefined);
  assert.equal(result.results[2].status, "FAILED");
  assert.equal(result.results[2].code, "UPSTREAM_TIMEOUT");
  assert.equal(result.evidenceSummary.resourceResultsTotal, 2);
  assert.equal(result.evidenceSummary.resourceResultsNotSuccessful, 1);
  assert.equal(result.policy.usesPersistedResourceAdapterResultsOnly, true);
});

test("does not invent resource evidence when no adapter results were persisted", () => {
  const result = createExecutionEvidenceAdapter().adapt({
    execution: { id: 49, status: "SUCCEEDED", result_text: "Work product", input_snapshot: { resourceExecutionPlan: [{ assignmentId: 1, state: "READY" }] } },
  });
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(result.results.length, 1);
  assert.equal(result.evidenceSummary.resourceResultsTotal, 0);
  assert.equal(result.evidenceSummary.externalResourceEvidenceIncluded, false);
});

test("maps rejected and skipped resource outcomes to non-success verification states", () => {
  const result = createExecutionEvidenceAdapter().adapt({
    execution: {
      id: 50, status: "SUCCEEDED", result_text: "Attempted task",
      input_snapshot: { resourceExecutionResults: [
        { assignmentId: 1, status: "REJECTED", code: "NOT_ALLOWED" },
        { assignmentId: 2, status: "SKIPPED", code: "NO_ADAPTER" },
      ] },
    },
  });
  assert.equal(result.status, "FAILED");
  assert.deepEqual(result.results.slice(1).map(item => item.status), ["BLOCKED", "SKIPPED"]);
});
