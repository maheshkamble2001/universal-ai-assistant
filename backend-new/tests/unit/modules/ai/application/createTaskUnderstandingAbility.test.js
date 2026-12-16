import test from "node:test";
import assert from "node:assert/strict";
import { createTaskUnderstandingAbility } from "../../../../../src/modules/ai/application/createTaskUnderstandingAbility.js";

const analysis = {
  taskSummary: "Create a portfolio website",
  intent: "Build a personal portfolio",
  goal: "Deliver a working portfolio website",
  taskType: "software-development",
  scope: "Design, implement and verify the website",
  explicitRequirements: ["Use React"],
  constraints: ["Use the existing project setup"],
  knownInformation: ["The user requested a portfolio website"],
  missingInformation: [],
  assumptions: ["A responsive layout is expected"],
  ambiguities: [],
  needsClarification: false,
  clarificationQuestion: "",
  successCriteria: ["Website builds successfully", "Main pages render"],
  riskLevel: "LOW",
};

function setup(reply = JSON.stringify(analysis)) {
  const calls = [];
  const ability = createTaskUnderstandingAbility({
    mainAIService: {
      async generate(input) {
        calls.push(input);
        return { providerId: "anthropic", model: "claude-haiku-5-5", reply };
      },
    },
  });
  return { ability, calls };
}

test("understands a task through Main AI without executing or mutating anything", async () => {
  const { ability, calls } = setup();
  const result = await ability.understand({ task: "Create a portfolio website" });
  assert.equal(result.understood, true);
  assert.equal(result.analysis.goal, analysis.goal);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].mode, "main");
  assert.match(calls[0].message, /Do NOT execute the task/);
});

test("preserves user-selected output, provider, model, resources and instructions", async () => {
  const { ability } = setup();
  const result = await ability.understand({
    task: "Build a website",
    userPreferences: {
      outputFormat: "React + TypeScript",
      providerId: "google-gemini",
      modelKey: "gemini-3-6-flash",
      resources: ["Design guide", "Existing repository"],
      instructions: "Use the existing UI style",
    },
  });
  assert.deepEqual(result.userPreferences, {
    outputFormat: "React + TypeScript",
    providerId: "google-gemini",
    modelKey: "gemini-3-6-flash",
    resources: ["Design guide", "Existing repository"],
    instructions: "Use the existing UI style",
  });
});

test("returns a clarification request without executing the task", async () => {
  const reply = JSON.stringify({
    ...analysis,
    needsClarification: true,
    clarificationQuestion: "Which pages should the website contain?",
    missingInformation: ["Required website pages"],
  });
  const { ability } = setup(reply);
  const result = await ability.understand({ task: "Create a website" });
  assert.equal(result.analysis.needsClarification, true);
  assert.equal(result.analysis.clarificationQuestion, "Which pages should the website contain?");
});

test("rejects empty and oversized task input before calling Main AI", async () => {
  const { ability, calls } = setup();
  await assert.rejects(ability.understand({ task: " " }), error => error.code === "TASK_UNDERSTANDING_INPUT_REQUIRED");
  await assert.rejects(ability.understand({ task: "x".repeat(8001) }), error => error.code === "TASK_UNDERSTANDING_INPUT_TOO_LONG");
  assert.equal(calls.length, 0);
});

test("accepts JSON wrapped in a markdown code fence", async () => {
  const { ability } = setup(`Here is the result:\n\`\`\`json\n${JSON.stringify(analysis)}\n\`\`\``);
  const result = await ability.understand({ task: "Create a portfolio website" });
  assert.equal(result.analysis.taskSummary, analysis.taskSummary);
});

test("rejects malformed model output", async () => {
  const { ability } = setup("I understand the task and will start now.");
  await assert.rejects(
    ability.understand({ task: "Create a website" }),
    error => error.code === "TASK_UNDERSTANDING_MALFORMED",
  );
});

test("rejects invalid risk levels and clarification responses without a question", async () => {
  const invalidRisk = setup(JSON.stringify({ ...analysis, riskLevel: "UNKNOWN" })).ability;
  await assert.rejects(invalidRisk.understand({ task: "Create a website" }), error => error.code === "TASK_UNDERSTANDING_RESPONSE_INVALID");
  const invalidClarification = setup(JSON.stringify({ ...analysis, needsClarification: true, clarificationQuestion: "" })).ability;
  await assert.rejects(invalidClarification.understand({ task: "Create a website" }), error => error.code === "TASK_UNDERSTANDING_RESPONSE_INVALID");
});

test("progress callback failures do not interrupt task understanding", async () => {
  const { ability } = setup();
  const result = await ability.understand({
    task: "Create a portfolio website",
    onProgress: async () => { throw new Error("progress unavailable"); },
  });
  assert.equal(result.understood, true);
});
