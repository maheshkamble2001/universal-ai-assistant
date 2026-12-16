import test from "node:test";
import assert from "node:assert/strict";
import { createTaskResultDeliveryAbility } from "../../../../../src/modules/ai/application/createTaskResultDeliveryAbility.js";

const task = { id: 42, title: "Prepare market report" };
const execution = { status: "SUCCEEDED", summary: { total: 2, succeeded: 2, failed: 0 }, results: [
  { subtaskId: "s1", status: "SUCCEEDED", result: { summary: "Research complete", api_key: "do-not-show" } },
  { subtaskId: "s2", status: "SUCCEEDED", result: { report: "Draft ready" } },
] };
const verification = { verified: true, status: "VERIFIED", summary: { criteriaTotal: 2, criteriaPassed: 2, criteriaFailed: 0, criteriaUncertain: 0 }, criteria: [
  { criterion: "Contains summary", status: "PASS", explanation: "Summary exists.", evidence: ["Output inspected."] },
  { criterion: "Contains recommendations", status: "PASS", explanation: "Recommendations exist." },
] };
const ability = createTaskResultDeliveryAbility();

test("prepares a verified report without changing verification", () => {
  const result = ability.prepare({ task, execution, verification });
  assert.equal(result.status, "COMPLETED_VERIFIED");
  assert.match(result.content, /COMPLETED_VERIFIED/);
  assert.equal(result.report.verified, true);
  assert.equal(result.policy.verificationStatusPreserved, true);
});
test("never labels unverified output as verified", () => {
  const result = ability.prepare({ task, execution, verification: { ...verification, verified: false, status: "NEEDS_REVIEW" } });
  assert.equal(result.status, "COMPLETED_REQUIRES_REVIEW");
  assert.equal(result.report.verified, false);
  assert.match(result.content, /not been fully verified/i);
});
test("reports failed execution and verification truthfully", () => {
  const result = ability.prepare({ task, execution: { ...execution, status: "PARTIAL_OR_FAILED" }, verification: { ...verification, verified: false, status: "FAILED" } });
  assert.equal(result.status, "COMPLETED_WITH_FAILURES");
});
test("supports JSON and text formats", () => {
  const json = ability.prepare({ task, execution, verification, outputFormat: "json" });
  assert.deepEqual(JSON.parse(json.content).task, { id: 42, title: task.title });
  const text = ability.prepare({ task, execution, verification, outputFormat: "text" });
  assert.match(text.content, /Verification: VERIFIED/);
});
test("redacts secret-like fields from step outputs", () => {
  const result = ability.prepare({ task, execution, verification });
  assert.doesNotMatch(result.content, /do-not-show|api_key/i);
  assert.match(result.content, /Research complete/);
});
test("can omit step details while preserving summary and criteria", () => {
  const result = ability.prepare({ task, execution, verification, includeStepDetails: false });
  assert.equal(result.report.steps, undefined);
  assert.match(result.content, /Verification/);
});
test("rejects invalid formats and verification statuses", () => {
  assert.throws(() => ability.prepare({ task, execution, verification, outputFormat: "xml" }), { code: "TASK_RESULT_DELIVERY_FORMAT_INVALID" });
  assert.throws(() => ability.prepare({ task, execution, verification: { status: "SUCCESS" } }), { code: "TASK_RESULT_DELIVERY_VERIFICATION_INVALID" });
});
test("requires task, execution and verification objects", () => {
  assert.throws(() => ability.prepare({ execution, verification }), { code: "TASK_RESULT_DELIVERY_INPUT_INVALID" });
  assert.throws(() => ability.prepare({ task, verification }), { code: "TASK_RESULT_DELIVERY_INPUT_INVALID" });
});
test("marks report as prepared but does not persist or send it", () => {
  const result = ability.prepare({ task, execution, verification });
  assert.equal(result.prepared, true);
  assert.equal(result.policy.persisted, false);
  assert.equal(result.policy.deliveredExternally, false);
});
