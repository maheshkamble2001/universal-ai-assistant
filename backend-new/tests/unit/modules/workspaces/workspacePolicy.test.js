import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceSlugBase, validateWorkspaceName } from "../../../../src/modules/workspaces/domain/workspacePolicy.js";
test("workspace names are trimmed and validated", () => {
  assert.deepEqual(validateWorkspaceName("  Engineering Team  "), { valid: true, name: "Engineering Team" });
  assert.equal(validateWorkspaceName("").message, "Workspace name is required.");
  assert.match(validateWorkspaceName("ab").message, /between 3 and 100/);
  assert.match(validateWorkspaceName("!!!").message, /letters or numbers/);
});
test("workspace slug normalization handles accents and punctuation", () => {
  assert.equal(createWorkspaceSlugBase("  Café & Tools! "), "cafe-tools");
});
