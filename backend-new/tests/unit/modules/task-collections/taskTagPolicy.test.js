import test from "node:test";
import assert from "node:assert/strict";
import { validateTaskTag } from "../../../../src/modules/task-collections/domain/taskTagPolicy.js";

test("tag validation normalizes name and creates a stable key", () => {
  const result = validateTaskTag({ name: "  Release   Planning " });
  assert.equal(result.valid, true);
  assert.deepEqual(result.value, { name: "Release Planning", key: "release-planning", color: null, description: "" });
});

test("tag validation supports accent normalization", () => {
  const result = validateTaskTag({ name: "Café Notes" });
  assert.equal(result.value.key, "cafe-notes");
});

test("tag validation normalizes valid hexadecimal colors", () => {
  const result = validateTaskTag({ name: "Urgent", color: "#AABBCC", description: "  Needs attention  " });
  assert.equal(result.valid, true);
  assert.equal(result.value.color, "#aabbcc");
  assert.equal(result.value.description, "Needs attention");
});

test("tag validation rejects missing, short, or overlong names", () => {
  for (const name of [" ", "A", "x".repeat(41)]) {
    assert.equal(validateTaskTag({ name }).valid, false);
  }
});

test("tag validation rejects unsupported names and malformed colors", () => {
  assert.equal(validateTaskTag({ name: "!!!" }).code, "TASK_TAG_NAME_INVALID");
  assert.equal(validateTaskTag({ name: "Release", color: "red" }).code, "TASK_TAG_COLOR_INVALID");
});

test("tag description is bounded", () => {
  const result = validateTaskTag({ name: "Research", description: "x".repeat(300) });
  assert.equal(result.value.description.length, 250);
});
