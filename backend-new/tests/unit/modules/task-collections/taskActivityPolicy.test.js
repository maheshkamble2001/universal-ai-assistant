import test from "node:test";
import assert from "node:assert/strict";
import { validateTaskActivity } from "../../../../src/modules/task-collections/domain/taskActivityPolicy.js";

test("activity event validates and normalizes a user-entered work record", () => {
  const result = validateTaskActivity({ eventType: "STARTED", note: "  Started API implementation ", occurredAt: "2027-01-02T10:00:00Z", locationName: "Home office" });
  assert.equal(result.valid, true);
  assert.equal(result.value.note, "Started API implementation");
  assert.equal(result.value.locationName, "Home office");
});

test("activity event rejects unsupported event types and oversized notes", () => {
  assert.equal(validateTaskActivity({ eventType: "DELETED" }).code, "TASK_ACTIVITY_EVENT_INVALID");
  assert.equal(validateTaskActivity({ eventType: "NOTE", note: "x".repeat(2001) }).code, "TASK_ACTIVITY_NOTE_INVALID");
});
