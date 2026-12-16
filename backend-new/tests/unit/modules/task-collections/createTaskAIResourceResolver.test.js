import test from "node:test";
import assert from "node:assert/strict";
import { createTaskAIResourceResolver } from "../../../../src/modules/task-collections/application/createTaskAIResourceResolver.js";

function setup({ assignment = null, eligible = [{ providerId: "groq", modelKey: "llama-3.3-70b-versatile" }], providerFails = false, providerFailureMessage = "Provider timed out." } = {}) {
  const calls = [];
  const runtimeRegistry = {
    getModel: () => ({ configured: true, capability: "chat-completion" }),
    async executeModel(providerId, modelKey, input) {
      calls.push(["assigned", providerId, modelKey, input]);
      if (providerFails) throw Object.assign(new Error(providerFailureMessage), { code: "AI_PROVIDER_TIMEOUT", statusCode: 504 });
      return { providerId, provider: "Groq", modelKey, model: "llama-3.3-70b", reply: "Assigned model result.", usage: { inputTokens: 10 } };
    },
  };
  const runtimeModelMapping = { async resolveEligibleModels() { return eligible; } };
  const mainAIService = {
    async generate(input) {
      calls.push(["main", input]);
      return { provider: "Anthropic Claude", providerId: "anthropic", model: "claude-haiku-5-5", text: "Main AI fallback result." };
    },
  };
  const resolver = createTaskAIResourceResolver({
    getTaskAIResourceAssignment: async () => assignment,
    runtimeRegistry,
    runtimeModelMapping,
    mainAIService,
  });
  return { resolver, calls };
}

test("uses Main AI by default when task has no assigned AI model", async () => {
  const { resolver, calls } = setup();
  const result = await resolver.generateForTask({ ownerUserId: 7, taskId: 10, message: "Do the task." });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "main");
  assert.equal(result.routing.executor, "main-ai");
  assert.equal(result.routing.fallbackUsed, false);
});

test("uses an eligible task-assigned provider and model", async () => {
  const { resolver, calls } = setup({ assignment: { id: 22, resource_type: "AI_MODEL", provider_slug: "groq", model_key: "llama-3.3-70b-versatile" } });
  const result = await resolver.generateForTask({ ownerUserId: 7, taskId: 10, message: "Do the task." });
  assert.equal(calls[0][0], "assigned");
  assert.equal(result.routing.executor, "task-assigned-ai");
  assert.equal(result.routing.fallbackUsed, false);
  assert.equal(result.routing.assignedResourceId, 22);
});

test("falls back to Main AI when assigned model is not eligible", async () => {
  const { resolver, calls } = setup({
    assignment: { id: 23, resource_type: "AI_MODEL", provider_slug: "groq", model_key: "disabled-model" },
    eligible: [],
  });
  const result = await resolver.generateForTask({ ownerUserId: 7, taskId: 10, message: "Do the task." });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "main");
  assert.equal(result.routing.fallbackUsed, true);
  assert.equal(result.routing.fallbackReason, "ASSIGNED_MODEL_NOT_ENABLED_AND_TESTED");
});

test("falls back to Main AI when assigned provider execution fails", async () => {
  const { resolver, calls } = setup({
    assignment: { id: 24, resource_type: "AI_MODEL", provider_slug: "groq", model_key: "llama-3.3-70b-versatile" },
    providerFails: true,
  });
  const result = await resolver.generateForTask({ ownerUserId: 7, taskId: 10, message: "Do the task." });
  assert.equal(calls.map(([type]) => type).join(","), "assigned,main");
  assert.equal(result.routing.fallbackUsed, true);
  assert.equal(result.routing.fallbackReason, "ASSIGNED_MODEL_EXECUTION_FAILED");
  assert.equal(result.routing.failure.code, "AI_PROVIDER_TIMEOUT");
});

test("rejects an empty task execution message", async () => {
  const { resolver } = setup();
  await assert.rejects(resolver.generateForTask({ message: " " }), (error) => error.code === "TASK_EXECUTION_MESSAGE_REQUIRED");
});


test("explicit user-selected provider and model take precedence over task assignment", async () => {
  const { resolver, calls } = setup({
    assignment: { id: 90, resource_type: "AI_MODEL", provider_slug: "anthropic", model_key: "claude-haiku-5-5" },
    eligible: [{ providerId: "groq", modelKey: "llama-3.3-70b-versatile" }],
  });
  const result = await resolver.generateForTask({
    ownerUserId: 7, taskId: 10, message: "Do the task.",
    userPreferences: { providerId: "groq", modelKey: "llama-3.3-70b-versatile" },
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "assigned");
  assert.equal(calls[0][1], "groq");
  assert.equal(result.routing.fallbackUsed, false);
});

test("does not silently fall back when explicitly selected model is unavailable", async () => {
  const { resolver, calls } = setup({ eligible: [] });
  await assert.rejects(
    resolver.generateForTask({
      ownerUserId: 7, taskId: 10, message: "Do the task.",
      userPreferences: { providerId: "groq", modelKey: "unavailable-model" },
    }),
    error => error.code === "USER_SELECTED_AI_MODEL_UNAVAILABLE" && error.statusCode === 409,
  );
  assert.equal(calls.length, 0);
});

test("does not silently fall back when explicitly selected provider execution fails", async () => {
  const { resolver, calls } = setup({ providerFails: true });
  await assert.rejects(
    resolver.generateForTask({
      ownerUserId: 7, taskId: 10, message: "Do the task.",
      userPreferences: { providerId: "groq", modelKey: "llama-3.3-70b-versatile" },
    }),
    error => error.code === "USER_SELECTED_AI_MODEL_EXECUTION_FAILED",
  );
  assert.equal(calls.map(([type]) => type).join(","), "assigned");
});

test("requires both provider and model for an explicit selection", async () => {
  const { resolver, calls } = setup();
  await assert.rejects(
    resolver.generateForTask({
      ownerUserId: 7, taskId: 10, message: "Do the task.",
      userPreferences: { providerId: "groq" },
    }),
    error => error.code === "USER_SELECTED_AI_MODEL_INCOMPLETE",
  );
  assert.equal(calls.length, 0);
});


test("redacts secret values from assigned-provider failure details before fallback", async () => {
  const { resolver } = setup({
    assignment: { id: 25, resource_type: "AI_MODEL", provider_slug: "groq", model_key: "llama-3.3-70b-versatile" },
    providerFails: true,
    providerFailureMessage: "Request failed: api_key=super-secret-value authorization: Bearer top-secret-token",
  });
  const result = await resolver.generateForTask({ ownerUserId: 7, taskId: 10, message: "Do the task." });
  assert.equal(result.routing.fallbackUsed, true);
  assert.doesNotMatch(result.routing.failure.message, /super-secret-value|top-secret-token/);
  assert.match(result.routing.failure.message, /\[REDACTED\]/);
});
