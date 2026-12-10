import test from "node:test";
import assert from "node:assert/strict";
import { TASK_CATEGORY_CATALOG, getTaskCategory, isBuiltInTaskCategory } from "../../../../src/modules/task-collections/domain/taskCategoryCatalog.js";

test("built-in task taxonomy covers broad human-work domains", () => {
  for (const key of ["professional", "technical", "business", "education", "research", "finance", "personal", "health-fitness", "custom"]) {
    assert.ok(getTaskCategory(key), `missing category: ${key}`);
  }
  assert.ok(TASK_CATEGORY_CATALOG.length >= 12);
});

test("category lookup is safe for unknown categories", () => {
  assert.equal(getTaskCategory("unknown"), null);
  assert.equal(isBuiltInTaskCategory("technical"), true);
  assert.equal(isBuiltInTaskCategory("my-custom-category"), false);
});
