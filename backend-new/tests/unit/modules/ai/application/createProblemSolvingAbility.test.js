import test from "node:test";
import assert from "node:assert/strict";
import { createProblemSolvingAbility } from "../../../../../src/modules/ai/application/createProblemSolvingAbility.js";

const valid = {
  problemStatement: "Build takes too long.",
  problemCategory: "Software performance",
  rootCauses: [{ cause: "Too many sequential tasks", explanation: "Independent work may be serialized.", kind: "HYPOTHESIS", evidence: [], confidence: 0.7 }],
  solutions: [{ title: "Parallelize independent steps", description: "Run safe independent build steps concurrently.", addressesCauses: ["Too many sequential tasks"], benefits: ["Shorter build time"], requirements: ["Dependency analysis"], risks: ["Resource contention"], tradeoffs: ["More complex logs"], firstSteps: ["Map build dependencies"], feasibility: "HIGH", impact: "HIGH" }],
  recommendation: { solutionTitle: "Parallelize independent steps", rationale: "It targets the suspected bottleneck.", caveats: ["Measure before and after."] },
  validationPlan: ["Compare clean build durations."],
  questions: ["Which build stage is slowest?"],
};

test("problem solving separates hypotheses and returns comparable safe solutions", async () => {
  let request;
  const ability = createProblemSolvingAbility({ mainAIService: { generate: async (input) => { request = input; return { text: JSON.stringify(valid), providerId: "anthropic", model: "claude-haiku-5-5" }; } } });
  const result = await ability.solveProblem({ problem: "Build is slow", goal: "Reduce build time", constraints: ["No database changes"] });
  assert.equal(result.solved, true);
  assert.equal(result.result.rootCauses[0].kind, "HYPOTHESIS");
  assert.equal(result.result.solutions[0].title, "Parallelize independent steps");
  assert.equal(result.governance.executed, false);
  assert.match(request.message, /Separate observed evidence from hypotheses/);
  assert.equal(request.mode, "main");
});

test("rejects missing problem and invalid solution count before calling Main AI", async () => {
  let calls = 0;
  const ability = createProblemSolvingAbility({ mainAIService: { generate: async () => { calls += 1; return {}; } } });
  await assert.rejects(() => ability.solveProblem({ problem: " " }), { code: "PROBLEM_SOLVING_INPUT_INVALID" });
  await assert.rejects(() => ability.solveProblem({ problem: "Issue", maxSolutions: 9 }), { code: "PROBLEM_SOLVING_INPUT_INVALID" });
  assert.equal(calls, 0);
});

test("rejects a recommendation that does not match a returned solution", async () => {
  const invalid = { ...valid, recommendation: { ...valid.recommendation, solutionTitle: "Not returned" } };
  const ability = createProblemSolvingAbility({ mainAIService: { generate: async () => JSON.stringify(invalid) } });
  await assert.rejects(() => ability.solveProblem({ problem: "Issue" }), { code: "PROBLEM_SOLVING_RESPONSE_INVALID" });
});

test("rejects unsupported model output instead of returning unvalidated content", async () => {
  const invalid = { ...valid, rootCauses: [] };
  const ability = createProblemSolvingAbility({ mainAIService: { generate: async () => JSON.stringify(invalid) } });
  await assert.rejects(() => ability.solveProblem({ problem: "Issue" }), { code: "PROBLEM_SOLVING_RESPONSE_INVALID" });
});
