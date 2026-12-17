import test from "node:test";
import assert from "node:assert/strict";
import { createAetherOptionalAbilityExecutor } from "../../../../../src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js";

test("invokes only routed ready abilities and passes bounded task context", async () => {
  const calls = [];
  const executor = createAetherOptionalAbilityExecutor({
    abilities: {
      13: { async solveProblem(input) { calls.push(["problem", input]); return { solved: true, result: { problemStatement: "Issue", solutions: [{ title: "Fix" }] } }; } },
      18: { async compose(input) { calls.push(["communication", input]); return { result: { draft: "draft" } }; } },
    },
  });
  const result = await executor.execute({
    routing: { selectedAbilities: [
      { id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" },
      { id: 14, name: "Research", status: "NEEDS_INPUT", missingInputs: ["sources"] },
      { id: 18, name: "Communication", status: "READY_TO_INVOKE" },
    ] },
    task: "Fix the issue and write an email update",
    context: "Customer reported a failure",
    responseLanguage: "mr",
  });
  assert.deepEqual(calls.map(call => call[0]), ["problem", "communication"]);
  assert.equal(calls[0][1].problem, "Fix the issue and write an email update");
  assert.equal(calls[1][1].purpose, "Fix the issue and write an email update");
  assert.equal(result.completed, 2);
  assert.equal(result.results[1].status, "NEEDS_INPUT");
  assert.equal(result.externalActionsPerformed, false);
  assert.equal(result.persisted, false);
});

test("passes per-ability structured inputs to research, decision and progress abilities", async () => {
  const calls = [];
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    14: { async investigate(input) { calls.push(["research", input]); return { researched: true, result: { researchQuestion: "Q", executiveSummary: "Summary", findings: [{ claim: "Claim", sourceIds: ["s1"] }] } }; } },
    15: { async evaluateDecision(input) { calls.push(["decision", input]); return { evaluated: true, result: { decisionQuestion: "Q", options: [{ title: "A" }, { title: "B" }] } }; } },
    17: { async assessProgress(input) { calls.push(["progress", input]); return { assessed: true, result: { overallStatus: "INSUFFICIENT_DATA", progressSummary: "Unknown" } }; } },
  } });
  const abilityInputs = {
    14: { sources: [{ id: "s1", text: "source" }] },
    15: { options: [{ title: "A" }, { title: "B" }] },
    17: { plan: { goal: "Goal", steps: [{ id: "s1", title: "Step" }] }, progress: [] },
  };
  const result = await executor.execute({
    routing: { selectedAbilities: [14, 15, 17].map(id => ({ id, name: String(id), status: "READY_TO_INVOKE" })) },
    abilityInputs, task: "Evaluate the work", responseLanguage: "en",
  });
  assert.equal(result.completed, 3);
  assert.equal(calls[0][1].question, "Evaluate the work");
  assert.equal(calls[0][1].sources.length, 1);
  assert.equal(calls[1][1].options.length, 2);
  assert.equal(calls[2][1].plan.goal, "Goal");
});

test("records an ability failure without claiming it completed", async () => {
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() { throw Object.assign(new Error("AI unavailable"), { code: "AI_UNAVAILABLE" }); } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [{ id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" }] },
    task: "Solve this problem",
  });
  assert.equal(result.failed, 1);
  assert.equal(result.results[0].status, "FAILED");
  assert.equal(result.results[0].errorCode, "AI_UNAVAILABLE");
});

test("rejects services that do not implement their ability contract", () => {
  assert.throws(() => createAetherOptionalAbilityExecutor({ abilities: { 18: {} } }), /does not implement compose/);
  assert.throws(() => createAetherOptionalAbilityExecutor({ abilities: { 10: {} } }), /between 11 and 20/);
});


test("chains completed ability output into the next ability context in routing order", async () => {
  const received = [];
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem(input) {
      return { solved: true, result: { problemStatement: "Issue", solutions: [{ title: "Add schema validation" }], rootCause: "Missing validation", recommendedFix: "Add schema validation" } };
    } },
    18: { async compose(input) {
      received.push(input.context);
      return { draft: "Customer update" };
    } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [
      { id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" },
      { id: 18, name: "Communication", status: "READY_TO_INVOKE" },
    ] },
    task: "Solve the issue and write a customer update",
  });
  assert.match(received[0], /Missing validation/);
  assert.match(received[0], /Add schema validation/);
  assert.deepEqual(result.chaining.completedAbilityIds, [13, 18]);
  assert.equal(result.completed, 2);
});

test("does not pass failed ability output into later ability context", async () => {
  let received = "";
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() { throw Object.assign(new Error("failed"), { code: "FAILED" }); } },
    18: { async compose(input) { received = input.context; return { draft: "Safe fallback draft" }; } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [
      { id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" },
      { id: 18, name: "Communication", status: "READY_TO_INVOKE" },
    ] },
    task: "Solve issue and write update",
  });
  assert.doesNotMatch(received, /PREVIOUS AETHER ABILITY OUTPUTS/);
  assert.equal(result.results[0].status, "FAILED");
  assert.equal(result.results[1].status, "COMPLETED");
});


test("executes dependencies first even when routing candidates are out of order", async () => {
  const calls = [];
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() { calls.push(13); return { solved: true, result: { problemStatement: "Issue", solutions: [{ title: "Known fix" }], rootCause: "Known" } }; } },
    15: { async evaluateDecision(input) { calls.push(15); return { evaluated: true, result: { decisionQuestion: "Q", options: [{ title: "A" }, { title: "B" }] } }; } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [
      { id: 15, name: "Decision", status: "READY_TO_INVOKE", dependsOn: [13], dependencyMode: "OPTIONAL_CONTEXT_FROM_PREVIOUS_ABILITY" },
      { id: 13, name: "Problem Solving", status: "READY_TO_INVOKE", dependsOn: [], dependencyMode: "NONE" },
    ] },
    task: "Solve and decide",
  });
  assert.deepEqual(calls, [13, 15]);
  assert.deepEqual(result.dependencyPlan.executionOrder, [13, 15]);
});

test("blocks a required dependent ability when its dependency fails", async () => {
  const calls = [];
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() { throw Object.assign(new Error("failed"), { code: "FAILED" }); } },
    15: { async evaluateDecision() { calls.push(15); return { evaluated: true, result: { decisionQuestion: "Q", options: [{ title: "A" }, { title: "B" }] } }; } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [
      { id: 15, name: "Decision", status: "READY_TO_INVOKE", dependsOn: [13], dependencyMode: "REQUIRED" },
      { id: 13, name: "Problem Solving", status: "READY_TO_INVOKE", dependsOn: [], dependencyMode: "NONE" },
    ] },
    task: "Solve and decide",
  });
  assert.deepEqual(calls, []);
  assert.equal(result.results.find(item => item.id === 15).status, "BLOCKED_DEPENDENCY");
  assert.equal(result.blockedByDependency, 1);
});

test("allows optional dependent ability to continue when prior ability fails", async () => {
  const calls = [];
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() { throw Object.assign(new Error("failed"), { code: "FAILED" }); } },
    15: { async evaluateDecision() { calls.push(15); return { evaluated: true, result: { decisionQuestion: "Q", options: [{ title: "A" }, { title: "B" }] } }; } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [
      { id: 15, name: "Decision", status: "READY_TO_INVOKE", dependsOn: [13], dependencyMode: "OPTIONAL_CONTEXT_FROM_PREVIOUS_ABILITY" },
      { id: 13, name: "Problem Solving", status: "READY_TO_INVOKE", dependsOn: [], dependencyMode: "NONE" },
    ] },
    task: "Solve and decide",
  });
  assert.deepEqual(calls, [15]);
  assert.equal(result.results.find(item => item.id === 15).status, "COMPLETED");
});


test("does not chain an ability output rejected by the quality gate", async () => {
  let received = "";
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() { return { solved: true, result: { rootCauses: [] } }; } },
    18: { async compose(input) { received = input.context; return { result: { draft: "Safe update" } }; } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [
      { id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" },
      { id: 18, name: "Communication", status: "READY_TO_INVOKE" },
    ] },
    task: "Solve issue and write an update",
  });
  assert.equal(result.results[0].status, "FAILED");
  assert.equal(result.results[0].errorCode, "ABILITY_OUTPUT_QUALITY_REJECTED");
  assert.equal(result.results[0].quality.outputForwardable, false);
  assert.doesNotMatch(received, /PREVIOUS AETHER ABILITY OUTPUTS/);
  assert.equal(result.qualityRejected, 1);
  assert.equal(result.results[1].status, "COMPLETED");
});


test("retries a known transient provider failure once and then completes", async () => {
  let attempts = 0;
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() {
      attempts += 1;
      if (attempts === 1) throw Object.assign(new Error("Temporary timeout"), { code: "AI_PROVIDER_TIMEOUT" });
      return { solved: true, result: { problemStatement: "Issue", solutions: [{ title: "Fix" }] } };
    } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [{ id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" }] },
    task: "Solve this problem",
  });
  assert.equal(attempts, 2);
  assert.equal(result.completed, 1);
  assert.equal(result.results[0].attempts, 2);
  assert.equal(result.retried, 1);
  assert.equal(result.recoveryEvents[0].category, "TRANSIENT_PROVIDER_OR_NETWORK");
});

test("does not retry quality-gate failures or unknown errors", async () => {
  let attempts = 0;
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() { attempts += 1; return { solved: true, result: { rootCauses: [] } }; } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [{ id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" }] },
    task: "Solve this problem",
  });
  assert.equal(attempts, 1);
  assert.equal(result.failed, 1);
  assert.equal(result.results[0].recovery.retry, false);
  assert.equal(result.results[0].recovery.category, "NON_RETRYABLE");
});

test("does not retry a transient-looking error when side effects may have occurred", async () => {
  let attempts = 0;
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() {
      attempts += 1;
      throw Object.assign(new Error("Timeout after action"), { code: "ETIMEDOUT", sideEffectsPossible: true });
    } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [{ id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" }] },
    task: "Solve this problem",
  });
  assert.equal(attempts, 1);
  assert.equal(result.results[0].recovery.retry, false);
  assert.equal(result.results[0].recovery.category, "NON_RETRYABLE");
});


test("emits safe execution audit events without including ability output", async () => {
  const events = [];
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    18: { async compose() { return { result: { draft: "private message content" } }; } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [{ id: 18, name: "Communication", status: "READY_TO_INVOKE" }] },
    task: "Write a message",
    taskId: 42,
    ownerUserId: 7,
    requestId: "request-1",
    onEvent: async event => events.push(event),
  });
  assert.deepEqual(events.map(event => event.eventType), ["STARTED", "COMPLETED", "SUMMARY"]);
  assert.equal(events[0].taskId, 42);
  assert.equal(events[0].ownerUserId, 7);
  assert.equal(events[1].durationMs >= 0, true);
  assert.equal(JSON.stringify(events).includes("private message content"), false);
  assert.equal(result.completed, 1);
});

test("audit callback failures never interrupt ability execution", async () => {
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    18: { async compose() { return { result: { draft: "safe" } }; } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [{ id: 18, name: "Communication", status: "READY_TO_INVOKE" }] },
    task: "Write a message",
    onEvent: async () => { throw new Error("audit store unavailable"); },
  });
  assert.equal(result.completed, 1);
});
