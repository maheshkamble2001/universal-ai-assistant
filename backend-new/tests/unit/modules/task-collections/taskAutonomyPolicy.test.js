import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateTaskAutonomy,
  getAITaskActionPermission,
} from "../../../../src/modules/task-collections/domain/taskAutonomyPolicy.js";

const enabledSettings = {
  enabled: true,
  actions: { create: true, update: true, delete: true },
};

test("AI autonomy is disabled by default", () => {
  const result = evaluateTaskAutonomy({ action: "CREATE", settings: null,  });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "AI_AUTONOMY_DISABLED");
});

test("unknown AI task actions are rejected", () => {
  const result = evaluateTaskAutonomy({ action: "EXPORT", settings: enabledSettings, hasPermission: true });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "AI_TASK_ACTION_INVALID");
});

test("each action must be explicitly enabled in user autonomy settings", () => {
  const result = evaluateTaskAutonomy({
    action: "DELETE",
    settings: { enabled: true, actions: { create: true, update: true, delete: false } },
    hasPermission: true,
  });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "AI_TASK_ACTION_NOT_ALLOWED");
});

test("confirmation-required actions cannot execute autonomously", () => {
  const result = evaluateTaskAutonomy({
    action: "DELETE",
    settings: { enabled: true, actions: { delete: true, deleteRequiresConfirmation: true } },
    hasPermission: true,
  });
  assert.equal(result.allowed, false);
  assert.equal(result.code, "AI_TASK_CONFIRMATION_REQUIRED");
});

test("enabled action is allowed without a separate management RBAC permission", () => {
  const result = evaluateTaskAutonomy({ action: "CREATE", settings: enabledSettings });
  assert.equal(result.allowed, true);
  assert.equal(result.permission, null);
});\n\ntest("action permission keys are stable and unknown actions have no permission", () => {
  assert.equal(getAITaskActionPermission("UPDATE"), "tasks.ai.update");
  assert.equal(getAITaskActionPermission("DELETE"), "tasks.ai.delete");
  assert.equal(getAITaskActionPermission("unknown"), null);
});
