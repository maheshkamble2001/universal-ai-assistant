const MAX_STEPS = 20;
const TERMINAL = new Set(["SUCCEEDED", "FAILED", "BLOCKED", "SKIPPED"]);
function problem(message, code, statusCode = 400) { throw Object.assign(new Error(message), { code, statusCode }); }
function safeObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) problem(`${label} must be an object.`, "TASK_EXECUTION_INPUT_INVALID");
  return value;
}
function safeText(value, label, max = 300, required = false) {
  if (value == null) {
    if (required) problem(`${label} is required.`, "TASK_EXECUTION_INPUT_INVALID");
    return "";
  }
  if (typeof value !== "string") problem(`${label} must be text.`, "TASK_EXECUTION_INPUT_INVALID");
  const result = value.trim();
  if (required && !result) problem(`${label} is required.`, "TASK_EXECUTION_INPUT_INVALID");
  if (result.length > max) problem(`${label} is too long.`, "TASK_EXECUTION_INPUT_INVALID");
  return result;
}
function normalizeSteps(plan, decomposition) {
  if (!Array.isArray(plan.steps) || !Array.isArray(plan.waves) || !Array.isArray(decomposition.subtasks)
    || !plan.steps.length || plan.steps.length > MAX_STEPS || plan.steps.length !== decomposition.subtasks.length) {
    problem("A complete execution plan and decomposition are required.", "TASK_EXECUTION_PLAN_INVALID");
  }
  const byId = new Map(plan.steps.map(step => [step?.subtaskId, step]));
  if (byId.size !== plan.steps.length || decomposition.subtasks.some(item => !byId.has(item.id))) {
    problem("Execution plan must cover each subtask exactly once.", "TASK_EXECUTION_PLAN_INVALID");
  }
  const seen = new Set();
  for (let index = 0; index < plan.waves.length; index += 1) {
    const wave = plan.waves[index];
    if (!Array.isArray(wave) || !wave.length) problem("Execution plan waves are invalid.", "TASK_EXECUTION_PLAN_INVALID");
    for (const id of wave) {
      if (!byId.has(id) || seen.has(id) || Number(byId.get(id).wave) !== index + 1) problem("Execution plan wave mapping is invalid.", "TASK_EXECUTION_PLAN_INVALID");
      seen.add(id);
    }
  }
  if (seen.size !== plan.steps.length) problem("Execution plan waves omit one or more steps.", "TASK_EXECUTION_PLAN_INVALID");
  return { byId, waves: plan.waves };
}
function boundedResult(value) {
  let serialized;
  try { serialized = JSON.stringify(value ?? null); } catch { problem("Execution step returned a non-serializable result.", "TASK_EXECUTION_RESULT_INVALID", 502); }
  if (Buffer.byteLength(serialized, "utf8") > 100_000) problem("Execution step result exceeds 100 KB.", "TASK_EXECUTION_RESULT_TOO_LARGE", 502);
  return value ?? null;
}

/**
 * Coordinates execution of a previously validated plan. Actual tool access is
 * delegated to an injected executor; this ability never discovers or invents tools.
 */
export function createTaskExecutionAbility({ executeStep, verifyStep = null } = {}) {
  if (typeof executeStep !== "function") throw new TypeError("An approved task step executor is required.");
  if (verifyStep != null && typeof verifyStep !== "function") throw new TypeError("verifyStep must be a function.");
  return Object.freeze({
    async execute({ task, plan, resolution, decomposition, approvalAuthorization = null, context = {}, requestId = null, onProgress = null } = {}) {
      safeObject(task, "task");
      safeObject(plan, "execution plan");
      safeObject(resolution, "resource resolution");
      safeObject(decomposition, "task decomposition");
      if (plan.readiness !== "READY") problem("Execution plan is not READY.", "TASK_EXECUTION_PLAN_NOT_READY", 409);
      if (resolution.readiness !== "READY") problem("Required resources are not resolved.", "TASK_EXECUTION_RESOURCES_NOT_READY", 409);
      if (plan.approvalRequired === true) {
        const status = String(approvalAuthorization?.status || "").toUpperCase();
        if (!["EXECUTION_AUTHORIZED", "EXECUTING"].includes(status)) {
          problem("A valid approval authorization is required before execution.", "TASK_EXECUTION_APPROVAL_REQUIRED", 403);
        }
      }
      const { byId, waves } = normalizeSteps(plan, decomposition);
      const results = new Map();
      const report = async (progress, stage) => { try { await onProgress?.({ progress, stage }); } catch { /* Progress is non-critical. */ } };
      await report(0, "Execution preflight complete");
      let completed = 0;
      for (let waveIndex = 0; waveIndex < waves.length; waveIndex += 1) {
        const waveIds = waves[waveIndex];
        const waveSteps = waveIds.map(id => byId.get(id));
        const parallel = waveSteps.length > 1 && waveSteps.every(step => step.executionMode === "PARALLEL");
        if (waveSteps.some(step => step.executionMode === "PARALLEL") && !parallel) {
          problem("Parallel execution wave contains a sequential step.", "TASK_EXECUTION_PLAN_INVALID");
        }
        const runOne = async step => {
          const dependencies = decomposition.subtasks.find(item => item.id === step.subtaskId)?.dependsOn || [];
          const dependencyIds = dependencies.map(index => decomposition.subtasks[index]?.id).filter(Boolean);
          const blockedBy = dependencyIds.filter(id => results.get(id)?.status !== "SUCCEEDED");
          if (blockedBy.length) return Object.freeze({ subtaskId: step.subtaskId, status: "BLOCKED", code: "DEPENDENCY_NOT_SUCCEEDED", blockedBy });
          await report(Math.round((completed / plan.steps.length) * 90), `Executing ${step.subtaskId}`);
          try {
            const output = await executeStep(Object.freeze({
              task, step, resourceResolution: resolution, dependencyResults: Object.freeze(dependencyIds.map(id => results.get(id))),
              context, requestId,
            }));
            const result = boundedResult(output);
            let verification = { verified: false, status: "NOT_CONFIGURED" };
            if (verifyStep) {
              const checked = await verifyStep({ task, step, result, context, requestId });
              verification = Object.freeze({
                verified: checked?.verified === true,
                status: safeText(checked?.status || (checked?.verified ? "VERIFIED" : "UNVERIFIED"), "verification status", 80),
                details: safeText(checked?.details || "", "verification details", 1000),
              });
            }
            return Object.freeze({
              subtaskId: step.subtaskId,
              status: verification.verified || !verifyStep ? "SUCCEEDED" : "FAILED",
              result,
              verification,
              code: verification.verified || !verifyStep ? null : "STEP_VERIFICATION_FAILED",
            });
          } catch (error) {
            return Object.freeze({
              subtaskId: step.subtaskId, status: "FAILED",
              code: safeText(error?.code || "TASK_STEP_EXECUTION_FAILED", "execution error code", 100),
              message: safeText(error?.message || "Task step execution failed.", "execution error message", 500),
            });
          }
        };
        const outcomes = parallel
          ? await Promise.all(waveSteps.map(runOne))
          : [await runOne(waveSteps[0]), ...await (async () => {
              const remaining = [];
              for (const step of waveSteps.slice(1)) remaining.push(await runOne(step));
              return remaining;
            })()];
        for (const outcome of outcomes) results.set(outcome.subtaskId, outcome);
        completed += outcomes.length;
        await report(Math.round((completed / plan.steps.length) * 90), `Completed execution wave ${waveIndex + 1}`);
        if (outcomes.some(item => item.status !== "SUCCEEDED")) {
          for (const laterWave of waves.slice(waveIndex + 1)) {
            for (const id of laterWave) results.set(id, Object.freeze({ subtaskId: id, status: "SKIPPED", code: "EARLIER_WAVE_FAILED" }));
          }
          break;
        }
      }
      const ordered = plan.steps.map(step => results.get(step.subtaskId) || Object.freeze({ subtaskId: step.subtaskId, status: "SKIPPED", code: "NOT_EXECUTED" }));
      const succeeded = ordered.filter(item => item.status === "SUCCEEDED").length;
      const failed = ordered.filter(item => item.status === "FAILED").length;
      const blocked = ordered.filter(item => item.status === "BLOCKED").length;
      const skipped = ordered.filter(item => item.status === "SKIPPED").length;
      await report(100, "Task execution coordination finished");
      return Object.freeze({
        executed: true,
        status: failed || blocked || skipped ? "PARTIAL_OR_FAILED" : "SUCCEEDED",
        summary: Object.freeze({ total: ordered.length, succeeded, failed, blocked, skipped }),
        results: Object.freeze(ordered),
        executionPolicy: Object.freeze({
          toolsInvokedOnlyThroughInjectedExecutor: true,
          approvalCheckedBeforeExecution: true,
          parallelismLimitedToDeclaredWaves: true,
          automaticProviderFallback: false,
          recordsMutatedByAbility: false,
        }),
      });
    },
  });
}
