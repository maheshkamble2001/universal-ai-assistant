import test from "node:test";
import assert from "node:assert/strict";
import { createResourceCapabilityResolutionAbility } from "../../../../../src/modules/ai/application/createResourceCapabilityResolutionAbility.js";

const analysis = {
  requiredResourceCapabilities: ["document-reading"],
  requiredToolCapabilities: ["web-search"],
  requiredUtilityCapabilities: ["pdf-export"],
};
const decomposition = { subtasks: [
  { id: "subtask-1", requiredResources: ["document-reading"], requiredTools: ["web-search"], requiredUtilities: [] },
  { id: "subtask-2", requiredResources: [], requiredTools: [], requiredUtilities: ["pdf-export"] },
] };
const catalog = [
  { id: "admin-doc", name: "Admin Document Store", source: "admin", type: "KNOWLEDGE", capabilities: ["document-reading"], enabled: true, tested: true, status: "available" },
  { id: "admin-search", name: "Admin Search", source: "admin", type: "TOOL", capabilities: ["web-search"], enabled: true, tested: true },
  { id: "admin-pdf", name: "Admin PDF", source: "admin", type: "UTILITY", capabilities: ["pdf-export"], enabled: true, tested: true },
  { id: "user-doc", name: "User Document Store", source: "user", type: "KNOWLEDGE", capabilities: ["document-reading"], enabled: true, tested: true },
];
function setup({ resources = catalog, internalCapabilities = [], checkProviderModel = null } = {}) {
  const calls = [];
  const ability = createResourceCapabilityResolutionAbility({
    listAvailableResources: async input => { calls.push(input); return resources; },
    listInternalCapabilities: async () => internalCapabilities,
    checkProviderModel,
  });
  return { ability, calls };
}
const run = (ability, overrides = {}) => ability.resolve({ analysis, decomposition, ...overrides });

test("resolves requirements using admin-configured resources by default", async () => {
  const { ability } = setup();
  const result = await run(ability);
  assert.equal(result.readiness, "READY");
  assert.equal(result.selectionPolicy, "TASK_ATTACHED_RESOURCES_FIRST");
  assert.deepEqual(result.requirements[0].resources.map(item => item.id), ["admin-doc"]);
  assert.equal(result.policy.resourcesInvoked, false);
});
test("does not request a utility already supplied by Main AI core", async () => {\n  const { ability } = setup({ internalCapabilities: ["pdf-export"] });\n  const result = await run(ability);\n  assert.equal(result.readiness, "READY");\n  assert.equal(result.internalCapabilities[0].source, "MAIN_AI_CORE");\n  assert.equal(result.resourceRequests.length, 0);\n});\ntest("creates request descriptors for missing external resources without persisting them", async () => {\n  const { ability } = setup({ resources: catalog.filter(item => item.id !== "admin-search") });\n  const result = await run(ability);\n  assert.equal(result.readiness, "BLOCKED");\n  assert.ok(result.resourceRequests.some(item => item.capability === "web-search" && item.status === "REQUEST_REQUIRED"));\n  assert.equal(result.policy.resourceRequestsPersisted, false);\n});\ntest("uses explicit user-selected resources without silently substituting task-attached resources", async () => {
  const { ability } = setup();
  const result = await run(ability, { userPreferences: { resources: ["user-doc"] } });
  assert.equal(result.readiness, "BLOCKED");
  assert.equal(result.selectionPolicy, "USER_SELECTED_RESOURCES");
  assert.equal(result.requirements[0].resources[0].id, "user-doc");
  assert.ok(result.gaps.some(item => item.capability === "web-search"));
});
test("does not treat disabled or untested resources as available", async () => {
  const { ability } = setup({ resources: catalog.map(item => item.id === "admin-doc" ? { ...item, tested: false } : item) });
  const result = await run(ability);
  assert.equal(result.readiness, "BLOCKED");
  assert.equal(result.requirements[0].status, "MISSING");
});
test("does not invent provider/model availability when no checker is configured", async () => {
  const { ability } = setup();
  const result = await run(ability, { userPreferences: { providerId: "groq", modelKey: "chosen-model" } });
  assert.equal(result.providerModel.status, "UNVERIFIED");
  assert.equal(result.readiness, "BLOCKED");
  assert.equal(result.policy.automaticProviderFallback, false);
});
test("checks an explicitly selected provider/model without selecting a replacement", async () => {
  const checks = [];
  const { ability } = setup({ checkProviderModel: async input => { checks.push(input); return { available: true, enabled: true, tested: true }; } });
  const result = await run(ability, { userPreferences: { providerId: "groq", modelKey: "chosen-model" } });
  assert.equal(result.providerModel.status, "AVAILABLE");
  assert.deepEqual(checks, [{ providerId: "groq", modelKey: "chosen-model", ownerUserId: null, taskId: null }]);
});
test("reports explicitly selected resources missing from catalog", async () => {
  const { ability } = setup();
  const result = await run(ability, { userPreferences: { resources: ["missing-resource"] } });
  assert.ok(result.gaps.some(item => item.reason === "USER_SELECTED_RESOURCE_NOT_FOUND"));
});
test("validates required input and catalog contract", async () => {
  const { ability } = setup();
  await assert.rejects(() => ability.resolve({ decomposition }), { code: "RESOURCE_RESOLUTION_ANALYSIS_REQUIRED" });
  const invalid = createResourceCapabilityResolutionAbility({ listAvailableResources: async () => ({}) });
  await assert.rejects(() => run(invalid), { code: "RESOURCE_RESOLUTION_CATALOG_INVALID" });
});
test("ignores non-ready resources and malformed catalog records", async () => {
  const { ability } = setup({ resources: [...catalog, { id: "bad", name: "Bad", source: "unknown", type: "TOOL", capabilities: ["web-search"], enabled: true, tested: true }] });
  const result = await run(ability);
  assert.equal(result.readiness, "READY");
  assert.equal(result.catalogCount, catalog.length);
});
test("progress callback errors do not fail resolution", async () => {
  const { ability } = setup();
  const result = await run(ability, { onProgress: () => { throw new Error("telemetry unavailable"); } });
  assert.equal(result.resolved, true);
});
test("requires a resource catalog resolver", () => {
  assert.throws(() => createResourceCapabilityResolutionAbility(), /resource catalog resolver is required/);
});
