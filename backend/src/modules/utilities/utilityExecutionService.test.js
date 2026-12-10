import assert from "node:assert/strict";
import test from "node:test";

import { createUtilityExecutor } from "./utilityExecutionService.js";
import { getUtilityCatalog, UTILITY_SCOPES } from "./utilityCatalog.js";

function createDatabase(profile = null) {
  return {
    prepare() {
      return { get: () => profile };
    },
  };
}

test("exposes separate Master Admin and AI runtime utility catalogues", () => {
  const management = getUtilityCatalog(UTILITY_SCOPES.MANAGEMENT);
  const runtime = getUtilityCatalog(UTILITY_SCOPES.AI_RUNTIME);

  assert.ok(management.length > 0);
  assert.ok(runtime.length > 0);
  assert.ok(management.every((item) => item.executionMode === "AI_ASSISTED_READ_ONLY"));
  assert.ok(runtime.every((item) => item.executionMode === "AI_ASSISTED_READ_ONLY"));
  assert.equal(management.some((item) => runtime.some((runtimeItem) => runtimeItem.key === item.key)), false);
});

test("rejects non-admin actors from management utilities", async () => {
  const execute = createUtilityExecutor({
    database: createDatabase(),
    generateAIResponse: async () => {
      throw new Error("AI must not be called");
    },
  });

  await assert.rejects(
    execute({
      scope: UTILITY_SCOPES.MANAGEMENT,
      utilityKey: "project-analysis",
      actor: { id: 2, isMasterAdmin: false },
      input: "Analyze this project",
    }),
    (error) => error.statusCode === 403,
  );
});

test("rejects an unknown utility key", async () => {
  const execute = createUtilityExecutor({
    database: createDatabase(),
    generateAIResponse: async () => {
      throw new Error("AI must not be called");
    },
  });

  await assert.rejects(
    execute({
      scope: UTILITY_SCOPES.AI_RUNTIME,
      utilityKey: "delete-database",
      actor: { id: 2 },
      input: "run it",
    }),
    (error) => error.statusCode === 404,
  );
});

test("executes an authorized runtime utility through the existing AI orchestrator", async () => {
  let captured;
  const execute = createUtilityExecutor({
    database: createDatabase(),
    generateAIResponse: async (...args) => {
      captured = args;
      return {
        status: 200,
        body: {
          success: true,
          data: { reply: "Plan created", provider: "Google Gemini", model: "gemini-test" },
        },
      };
    },
  });

  const result = await execute({
    scope: UTILITY_SCOPES.AI_RUNTIME,
    utilityKey: "task-planning",
    actor: { id: 12, isActive: true },
    input: "Plan a small feature",
    responseLanguage: "mr",
  });

  assert.equal(result.result.reply, "Plan created");
  assert.equal(result.result.provider, "Google Gemini");
  assert.equal(captured[2].length, 0);
  assert.equal(captured[3], "mr");
  assert.match(captured[0], /Task Planning/);
  assert.match(captured[0], /Do not execute code/);
});

test("rejects invalid input and unsupported languages", async () => {
  const execute = createUtilityExecutor({
    database: createDatabase(),
    generateAIResponse: async () => ({ status: 200, body: { success: true, data: { reply: "ok" } } }),
  });

  await assert.rejects(
    execute({
      scope: UTILITY_SCOPES.AI_RUNTIME,
      utilityKey: "task-planning",
      actor: { id: 1 },
      input: " ",
    }),
    (error) => error.statusCode === 400,
  );

  await assert.rejects(
    execute({
      scope: UTILITY_SCOPES.AI_RUNTIME,
      utilityKey: "task-planning",
      actor: { id: 1 },
      input: "Do something",
      responseLanguage: "xx",
    }),
    (error) => error.statusCode === 400,
  );
});

test("requires an enabled, workspace-authorized AI profile when one is selected", async () => {
  let profileLookupCount = 0;
  const database = {
    prepare() {
      return {
        get() {
          profileLookupCount += 1;
          return null;
        },
      };
    },
  };
  const execute = createUtilityExecutor({
    database,
    generateAIResponse: async () => {
      throw new Error("AI must not be called");
    },
  });

  await assert.rejects(
    execute({
      scope: UTILITY_SCOPES.AI_RUNTIME,
      utilityKey: "independent-analysis",
      actor: { id: 9 },
      input: "Analyze this",
      profileId: 88,
    }),
    (error) => error.statusCode === 404,
  );
  assert.equal(profileLookupCount, 1);
});
