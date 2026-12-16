import test from "node:test";
import assert from "node:assert/strict";
import { createTaskResourceExecutionRegistry } from "../../../../src/modules/task-collections/application/taskResourceExecutionRegistry.js";
import { createNodeCryptoTaskResourceAdapter } from "../../../../src/modules/task-collections/application/createNodeCryptoTaskResourceAdapter.js";
import { createKnowledgeSourceTaskResourceAdapter } from "../../../../src/modules/task-collections/application/createKnowledgeSourceTaskResourceAdapter.js";
import { createStorageFileReference } from "../../../../src/modules/storage/application/storageFileReference.js";

test("plans assigned tools as pending when no adapter is registered", () => {
  const registry = createTaskResourceExecutionRegistry();
  const [item] = registry.plan([{ id: 3, resource_id: 55, resource_type: "TOOL", display_name: "GitHub CLI" }]);
  assert.equal(item.state, "ADAPTER_UNAVAILABLE");
  assert.equal(item.executionAllowed, false);
  assert.equal(item.resourceId, 55);
});

test("does not mark a registered adapter as executed", () => {
  const registry = createTaskResourceExecutionRegistry({ adapters: { API: { execute: async () => ({}) } } });
  const [item] = registry.plan([{ id: 4, resource_type: "API", display_name: "Example API" }]);
  assert.equal(item.state, "DISABLED");
  assert.equal(item.executionAllowed, false);
});

test("keeps AI model routing separate from external resource adapters", () => {
  const registry = createTaskResourceExecutionRegistry();
  const [item] = registry.plan([{ id: 5, resource_type: "AI_MODEL", display_name: "Assigned model" }]);
  assert.equal(item.state, "AI_ROUTER_MANAGED");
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
  assert.equal(browser.state, "ADAPTER_UNAVAILABLE");
});

test("executes only explicitly enabled operations supported by the matching resource adapter", async () => {
  const calls = [];
  const githubAdapter = {
    resourceKey: "github",
    capabilities: ["GET_REPOSITORY"],
    async execute(input) { calls.push(input); return { repository: { full_name: "owner/repo" } }; },
  };
  const registry = createTaskResourceExecutionRegistry({ adapters: { "TOOL:github": githubAdapter } });
  const outcomes = await registry.executeConfigured([
    { id: 1, resource_type: "TOOL", resource_key: "github", configuration_json: { execution: { enabled: true, operation: "GET_REPOSITORY", input: { owner: "owner", repo: "repo" } } } },
    { id: 2, resource_type: "TOOL", resource_key: "github", configuration_json: { execution: { enabled: false, operation: "GET_REPOSITORY", input: {} } } },
    { id: 3, resource_type: "TOOL", resource_key: "github", configuration_json: { execution: { enabled: true, operation: "DELETE_REPOSITORY", input: {} } } },
    { id: 4, resource_type: "TOOL", resource_key: "browser", configuration_json: { execution: { enabled: true, operation: "GET_REPOSITORY", input: {} } } },
  ]);
  assert.equal(calls.length, 1);
  assert.equal(outcomes.length, 3);
  assert.equal(outcomes[0].status, "SUCCEEDED");
  assert.equal(outcomes[1].code, "RESOURCE_OPERATION_NOT_ALLOWED");
  assert.equal(outcomes[2].code, "RESOURCE_ADAPTER_UNAVAILABLE");
});


test("reports disabled, operation-required, unsupported and ready resource states", () => {
  const adapter = { resourceKey: "github", capabilities: ["GET_REPOSITORY"], execute: async () => ({}) };
  const registry = createTaskResourceExecutionRegistry({ adapters: { "TOOL:github": adapter } });
  const rows = registry.plan([
    { id: 8, resource_type: "TOOL", resource_key: "github" },
    { id: 9, resource_type: "TOOL", resource_key: "github", configuration_json: { execution: { enabled: true } } },
    { id: 10, resource_type: "TOOL", resource_key: "github", configuration_json: { execution: { enabled: true, operation: "DELETE_REPOSITORY" } } },
    { id: 11, resource_type: "TOOL", resource_key: "github", configuration_json: { execution: { enabled: true, operation: "GET_REPOSITORY" } } },
  ]);
  assert.deepEqual(rows.map(row => row.state), ["DISABLED", "OPERATION_REQUIRED", "OPERATION_UNSUPPORTED", "READY"]);
  assert.equal(rows[3].executionAllowed, true);
  assert.equal(rows[3].adapterResourceKey, "github");
});

test("routes AI providers, models and functionalities through the AI router", () => {
  const registry = createTaskResourceExecutionRegistry();
  const rows = registry.plan(["AI_PROVIDER", "AI_MODEL", "AI_FUNCTIONALITY"].map((resource_type, id) => ({ id, resource_type })));
  assert.deepEqual(rows.map(row => row.state), ["AI_ROUTER_MANAGED", "AI_ROUTER_MANAGED", "AI_ROUTER_MANAGED"]);
});

test("plans and executes the registered Node crypto library only when explicitly enabled", async () => {
  const adapter = createNodeCryptoTaskResourceAdapter();
  const registry = createTaskResourceExecutionRegistry({ adapters: { "LIBRARY:node-crypto": adapter } });
  const assignment = {
    id: 91,
    resource_type: "LIBRARY",
    resource_key: "node-crypto",
    configuration_json: { execution: { enabled: true, operation: "HASH_SHA256", input: { value: "hello" } } },
  };
  const [plan] = registry.plan([assignment]);
  assert.equal(plan.state, "READY");
  assert.equal(plan.executionAllowed, true);
  const [outcome] = await registry.executeConfigured([assignment]);
  assert.equal(outcome.status, "SUCCEEDED");
  assert.equal(outcome.result.algorithm, "sha256");
  assert.equal(outcome.result.digest, "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
});

test("passes authenticated owner context to Knowledge Source adapters", async () => {
  const fileId = createStorageFileReference("server-filesystem", "users/42/knowledge/source.txt");
  let requestedKey = null;
  const adapter = createKnowledgeSourceTaskResourceAdapter({
    storageProviderManager: {
      async getFile({ key }) { requestedKey = key; return { body: Buffer.from("source content"), contentType: "text/plain" }; },
    },
  });
  const registry = createTaskResourceExecutionRegistry({ adapters: { KNOWLEDGE_SOURCE: adapter } });
  const assignment = {
    id: 92,
    resource_type: "KNOWLEDGE_SOURCE",
    resource_key: "company-handbook",
    configuration_json: { execution: { enabled: true, operation: "READ_TEXT_DOCUMENT", input: { fileId } } },
  };
  const [plan] = registry.plan([assignment]);
  assert.equal(plan.state, "READY");
  const [outcome] = await registry.executeConfigured([assignment], { ownerUserId: 42 });
  assert.equal(outcome.status, "SUCCEEDED");
  assert.equal(outcome.result.text, "source content");
  assert.equal(requestedKey, "users/42/knowledge/source.txt");
});
