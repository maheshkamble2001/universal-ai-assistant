import test from "node:test";
import assert from "node:assert/strict";
import { createTaskAnalysisAbility } from "../../../../../src/modules/ai/application/createTaskAnalysisAbility.js";

const understanding = {
  analysis: {
    taskSummary: "Build a portfolio website",
    intent: "Create a personal portfolio",
    goal: "Deliver a working, responsive portfolio website",
    successCriteria: ["Website builds", "Pages render"],
    riskLevel: "LOW",
    needsClarification: false,
  },
};

const analysis = {
  summary: "Build and verify a responsive portfolio website.",
  complexity: "MODERATE",
  complexityReason: "The work includes design, implementation and verification.",
  estimatedEffort: { value: 2, unit: "DAYS" },
  dependencies: [{ description: "Confirm required page content", type: "INFORMATION", requiredBeforeExecution: true }],
  requiredAbilities: ["Frontend development", "UI design", "Testing"],
  requiredResources: ["Existing repository", "Design reference"],
  requiredTools: ["Code editor", "Browser"],
  requiredUtilities: ["Build and test runner"],
  risks: [{ description: "Existing styles may conflict", severity: "MEDIUM", mitigation: "Inspect current styles before changes." }],
  executionStages: [
    { name: "Inspect", objective: "Review project structure", dependsOn: [], canRunInParallel: false },
    { name: "Implement", objective: "Build the portfolio", dependsOn: [0], canRunInParallel: false },
    { name: "Verify", objective: "Run build and checks", dependsOn: [1], canRunInParallel: false },
  ],
  parallelizable: false,
  humanApprovalRecommended: false,
  successCriteria: ["Build succeeds", "Portfolio pages render responsively"],
  openQuestions: [],
  confidence: 0.91,
};

function setup(reply = JSON.stringify(analysis)) {
  const calls = [];
  const ability = createTaskAnalysisAbility({
    mainAIService: {
      async generate(input) {
        calls.push(input);
        return { providerId: "anthropic", model: "claude-haiku-5-5", reply };
      },
    },
  });
  return { ability, calls };
}

test("analyzes an understood task without executing it", async () => {
  const { ability, calls } = setup();
  const result = await ability.analyze({ task: "Build a portfolio website", understanding });
  assert.equal(result.analyzed, true);
  assert.equal(result.analysis.complexity, "MODERATE");
  assert.equal(result.analysis.executionStages.length, 3);
  assert.equal(result.taskUnderstanding, understanding.analysis);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].mode, "main");
  assert.match(calls[0].message, /Do NOT execute tasks/);
  assert.match(calls[0].message, /Name resource\/tool\/utility needs by capability/);
});

test("requires Task Understanding before Task Analysis", async () => {
  const { ability, calls } = setup();
  await assert.rejects(
    ability.analyze({ task: "Build a website" }),
    error => error.code === "TASK_ANALYSIS_UNDERSTANDING_REQUIRED",
  );
  assert.equal(calls.length, 0);
});

test("rejects Task Understanding results without a task summary or goal", async () => {
  const { ability } = setup();
  await assert.rejects(
    ability.analyze({ task: "Build a website", understanding: { analysis: { taskSummary: "Build it" } } }),
    error => error.code === "TASK_ANALYSIS_UNDERSTANDING_INVALID",
  );
});

test("validates complexity, effort, confidence, dependencies and risks", async () => {
  for (const invalid of [
    { ...analysis, complexity: "UNKNOWN" },
    { ...analysis, estimatedEffort: { value: -1, unit: "DAYS" } },
    { ...analysis, confidence: 2 },
    { ...analysis, dependencies: [{ description: "Bad dependency", type: "MAGIC" }] },
    { ...analysis, risks: [{ description: "Bad risk", severity: "EXTREME" }] },
  ]) {
    const { ability } = setup(JSON.stringify(invalid));
    await assert.rejects(
      ability.analyze({ task: "Build a website", understanding }),
      error => error.code === "TASK_ANALYSIS_RESPONSE_INVALID",
    );
  }
});

test("rejects execution stages with invalid dependency indexes", async () => {
  const { ability } = setup(JSON.stringify({
    ...analysis,
    executionStages: [{ name: "Implement", objective: "Build it", dependsOn: [-1] }],
  }));
  await assert.rejects(
    ability.analyze({ task: "Build a website", understanding }),
    error => error.code === "TASK_ANALYSIS_RESPONSE_INVALID",
  );
});

test("accepts JSON wrapped in a markdown code fence", async () => {
  const { ability } = setup(`Result:
${"`"}${"`"}${"`"}json
${JSON.stringify(analysis)}
${"`"}${"`"}${"`"}`);
  const result = await ability.analyze({ task: "Build a website", understanding });
  assert.equal(result.analysis.summary, analysis.summary);
});

test("rejects malformed Main AI output", async () => {
  const { ability } = setup("This task is moderate complexity.");
  await assert.rejects(
    ability.analyze({ task: "Build a website", understanding }),
    error => error.code === "TASK_ANALYSIS_MALFORMED",
  );
});

test("progress callback failures do not interrupt analysis", async () => {
  const { ability } = setup();
  const result = await ability.analyze({
    task: "Build a website",
    understanding,
    onProgress: async () => { throw new Error("telemetry unavailable"); },
  });
  assert.equal(result.analyzed, true);
});

test("rejects missing model-generated required fields as an upstream AI error", async () => {
  const { ability } = setup(JSON.stringify({ ...analysis, summary: 42 }));
  await assert.rejects(
    ability.analyze({ task: "Build a website", understanding }),
    error => error.code === "TASK_ANALYSIS_RESPONSE_INVALID" && error.statusCode === 502,
  );
});

test("rejects forward or cyclic execution-stage dependencies", async () => {
  const { ability } = setup(JSON.stringify({
    ...analysis,
    executionStages: [
      { name: "First", objective: "Start", dependsOn: [1] },
      { name: "Second", objective: "Finish", dependsOn: [0] },
    ],
  }));
  await assert.rejects(
    ability.analyze({ task: "Build a website", understanding }),
    error => error.code === "TASK_ANALYSIS_RESPONSE_INVALID",
  );
});
