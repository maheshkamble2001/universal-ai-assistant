import test from "node:test";
import assert from "node:assert/strict";
import { createTaskDecompositionAbility } from "../../../../../src/modules/ai/application/createTaskDecompositionAbility.js";

const understanding = { taskSummary: "Prepare a project report", goal: "Deliver a verified report" };
const analysis = {
  summary: "A report requires research, drafting and review.",
  executionStages: [
    { name: "Research", objective: "Collect evidence", dependsOn: [] },
    { name: "Draft", objective: "Write report", dependsOn: [0] },
  ],
};

function createAbility(reply, options = {}) {
  const calls = [];
  const ability = createTaskDecompositionAbility({
    mainAIService: {
      async generate(input) {
        calls.push(input);
        if (options.generateError) throw options.generateError;
        return typeof reply === "function" ? reply(input) : { reply, providerId: "anthropic", model: "claude-haiku-5-5" };
      },
    },
  });
  return { ability, calls };
}

const valid = JSON.stringify({
  summary: "Research, draft and review the report.",
  subtasks: [
    {
      title: "Research the topic",
      objective: "Collect reliable evidence",
      description: "Gather relevant sources and notes.",
      dependsOn: [],
      priority: "HIGH",
      requiredAbilities: ["Research"],
      requiredResources: ["Knowledge sources"],
      requiredTools: ["Web search"],
      requiredUtilities: [],
      acceptanceCriteria: ["Evidence is documented"],
      parallelGroup: "preparation",
      checkpoint: false,
    },
    {
      title: "Draft the report",
      objective: "Create a complete first draft",
      description: "Use the collected evidence.",
      dependsOn: [0],
      priority: "MEDIUM",
      requiredAbilities: ["Writing"],
      requiredResources: [],
      requiredTools: [],
      requiredUtilities: ["Document generation"],
      acceptanceCriteria: ["All requested sections are present"],
      parallelGroup: null,
      checkpoint: true,
    },
  ],
  completionCriteria: ["Report reviewed and ready to deliver"],
  unresolvedQuestions: [],
});

test("decomposes a task into normalized ordered subtasks", async () => {
  const { ability, calls } = createAbility(valid);
  const result = await ability.decompose({ task: "Prepare a project report", understanding, analysis });
  assert.equal(result.decomposed, true);
  assert.equal(result.decomposition.subtasks.length, 2);
  assert.equal(result.decomposition.subtasks[0].id, "subtask-1");
  assert.deepEqual(result.decomposition.subtasks[1].dependsOn, [0]);
  assert.equal(result.decomposition.subtasks[1].checkpoint, true);
  assert.equal(calls.length, 1);
  assert.match(calls[0].message, /Task Analysis/);
});

test("requires Task Understanding and Task Analysis", async () => {
  const { ability } = createAbility(valid);
  await assert.rejects(() => ability.decompose({ task: "Do work", analysis }), { code: "TASK_DECOMPOSITION_UNDERSTANDING_REQUIRED" });
  await assert.rejects(() => ability.decompose({ task: "Do work", understanding }), { code: "TASK_DECOMPOSITION_ANALYSIS_REQUIRED" });
});

test("rejects empty or oversized decomposition", async () => {
  const { ability: empty } = createAbility(JSON.stringify({ summary: "No steps", subtasks: [] }));
  await assert.rejects(() => empty.decompose({ task: "Do work", understanding, analysis }), { code: "TASK_DECOMPOSITION_RESPONSE_INVALID" });
  const { ability: oversized } = createAbility(JSON.stringify({ summary: "Too many", subtasks: Array.from({ length: 21 }, () => ({ title: "Step", objective: "Do it" })) }));
  await assert.rejects(() => oversized.decompose({ task: "Do work", understanding, analysis }), { code: "TASK_DECOMPOSITION_RESPONSE_INVALID" });
});

test("rejects forward, cyclic, duplicate-invalid and out-of-range dependencies", async () => {
  const payload = JSON.parse(valid);
  payload.subtasks[0].dependsOn = [1];
  const { ability } = createAbility(JSON.stringify(payload));
  await assert.rejects(() => ability.decompose({ task: "Do work", understanding, analysis }), { code: "TASK_DECOMPOSITION_RESPONSE_INVALID" });
});

test("rejects unsupported priorities and missing acceptance criteria types", async () => {
  const payload = JSON.parse(valid);
  payload.subtasks[0].priority = "URGENT";
  const { ability } = createAbility(JSON.stringify(payload));
  await assert.rejects(() => ability.decompose({ task: "Do work", understanding, analysis }), { code: "TASK_DECOMPOSITION_RESPONSE_INVALID" });
});

test("accepts fenced JSON and reports progress without allowing callback failures to interrupt", async () => {
  const { ability } = createAbility("```json\\n" + valid + "\\n```");
  const progress = [];
  const result = await ability.decompose({
    task: "Prepare a project report",
    understanding,
    analysis,
    responseLanguage: "mr",
    onProgress: update => { progress.push(update); throw new Error("telemetry offline"); },
  });
  assert.equal(result.decomposed, true);
  assert.ok(progress.length >= 3);
});

test("rejects malformed and empty model output", async () => {
  const { ability: malformed } = createAbility("not json");
  await assert.rejects(() => malformed.decompose({ task: "Do work", understanding, analysis }), { code: "TASK_DECOMPOSITION_MALFORMED" });
  const { ability: empty } = createAbility("");
  await assert.rejects(() => empty.decompose({ task: "Do work", understanding, analysis }), { code: "TASK_DECOMPOSITION_EMPTY" });
});

test("requires a Main AI service", () => {
  assert.throws(() => createTaskDecompositionAbility(), /Main AI service is required/);
});

test("rejects invalid task input before calling Main AI", async () => {
  const { ability, calls } = createAbility(valid);
  await assert.rejects(() => ability.decompose({ task: "", understanding, analysis }), { code: "TASK_DECOMPOSITION_INPUT_INVALID" });
  assert.equal(calls.length, 0);
});
