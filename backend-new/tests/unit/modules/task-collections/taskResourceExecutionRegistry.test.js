import test from "node:test";
import assert from "node:assert/strict";
import { createTaskResourceExecutionRegistry } from "../../../../src/modules/task-collections/application/taskResourceExecutionRegistry.js";

test("plans assigned tools as pending when no adapter is registered", () => {
  const registry = createTaskResourceExecutionRegistry();
  const [item] = registry.plan([{ id: 3, resource_id: 55, resource_type: "TOOL", display_name: "GitHub CLI" }]);
  assert.equal(item.state, "PENDING_ADAPTER");
  assert.equal(item.executionAllowed, false);
  assert.equal(item.resourceId, 55);
});

test("does not mark a registered adapter as executed", () => {
  const registry = createTaskResourceExecutionRegistry({ adapters: { API: { execute: async () => ({}) } } });
  const [item] = registry.plan([{ id: 4, resource_type: "API", display_name: "Example API" }]);
  assert.equal(item.state, "ADAPTER_REGISTERED_NOT_EXECUTED");
  assert.equal(item.executionAllowed, false);
});

test("keeps AI model routing separate from external resource adapters", () => {
  const registry = createTaskResourceExecutionRegistry();
  const [item] = registry.plan([{ id: 5, resource_type: "AI_MODEL", display_name: "Assigned model" }]);
  assert.equal(item.state, "HANDLED_BY_AI_ROUTER");
  assert.equal(item.executionAllowed, false);
});

test("matches adapters by resource type and resource key without enabling execution", () => {
  const githubAdapter = { resourceKey: "github", capabilities: ["GET_REPOSITORY"], execute: async () => ({}) };
  const registry = createTaskResourceExecutionRegistry({ adapters: { "TOOL:github": githubAdapter } });
  const [github, browser] = registry.plan([
    { id: 6, resource_type: "TOOL", resource_key: "github", display_name: "GitHub" },
    { id: 7, resource_type: "TOOL", resource_key: "browser", display_name: "Browser" },
  ]);
  assert.equal(github.adapterAvailable, true);
  assert.equal(github.adapterResourceKey, "github");
  assert.deepEqual(github.capabilities, ["GET_REPOSITORY"]);
  assert.equal(github.executionAllowed, false);
  assert.equal(browser.adapterAvailable, false);
  assert.equal(browser.state, "PENDING_ADAPTER");
});
