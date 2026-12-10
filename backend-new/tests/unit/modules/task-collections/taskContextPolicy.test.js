import test from "node:test";
import assert from "node:assert/strict";
import { validateTaskContext } from "../../../../src/modules/task-collections/domain/taskContextPolicy.js";

test("task context normalizes schedule, place, purpose and recurrence", () => {
  const result = validateTaskContext({ purpose: "  Deliver feature ", method: "Pair programming", plannedStartAt: "2027-01-02T10:00:00+05:30", plannedEndAt: "2027-01-02T12:00:00+05:30", timezone: "Asia/Kolkata", locationType: "OFFICE", locationName: "Pune Office", recurrence: "WEEKLY", estimatedDurationMinutes: 120 });
  assert.equal(result.valid, true);
  assert.equal(result.value.purpose, "Deliver feature");
  assert.equal(result.value.locationType, "OFFICE");
  assert.equal(result.value.estimatedDurationMinutes, 120);
  assert.equal(result.value.plannedStartAt, "2027-01-02T04:30:00.000Z");
});

test("task context applies safe defaults", () => {
  const result = validateTaskContext({});
  assert.deepEqual({ locationType: result.value.locationType, recurrence: result.value.recurrence, purpose: result.value.purpose }, { locationType: "OTHER", recurrence: "NONE", purpose: "" });
});

test("task context rejects invalid schedule order and duration", () => {
  assert.equal(validateTaskContext({ plannedStartAt: "2027-01-03", plannedEndAt: "2027-01-02" }).code, "TASK_CONTEXT_DATE_ORDER_INVALID");
  assert.equal(validateTaskContext({ estimatedDurationMinutes: 10081 }).code, "TASK_CONTEXT_DURATION_INVALID");
});

test("task context rejects unsupported location and recurrence", () => {
  assert.equal(validateTaskContext({ locationType: "GPS_TRACKING" }).code, "TASK_CONTEXT_LOCATION_INVALID");
  assert.equal(validateTaskContext({ recurrence: "HOURLY" }).code, "TASK_CONTEXT_RECURRENCE_INVALID");
});
