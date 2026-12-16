function plain(row) {
  return row?.get ? row.get({ plain: true }) : row;
}

function problem(message, code, statusCode = 409, details = {}) {
  throw Object.assign(new Error(message), { code, statusCode, ...details });
}

function compact(value, max = 12000) {
  try { return JSON.stringify(value).slice(0, max); }
  catch { return "{}"; }
}

/**
 * Coordinates Aether's pre-execution abilities before handing work to the
 * existing task execution service. It deliberately does not duplicate the
 * resource adapters, persistence, execution history or approval lifecycle.
 *
 * Verification, delivery and learning remain separate post-execution stages
 * until the existing execution result exposes evidence suitable for them.
 */
export function createAetherTaskExecutionPipelineService({
  taskExecutionService,
  taskService,
  taskUnderstandingAbility,
  taskAnalysisAbility,
  taskDecompositionAbility,
  executionPlanningAbility,
  resourceResolutionAbility,
  resourceRequestService = null,
} = {}) {
  const required = {
    taskExecutionService, taskService, taskUnderstandingAbility,
    taskAnalysisAbility, taskDecompositionAbility, executionPlanningAbility,
    resourceResolutionAbility,
  };
  if (Object.values(required).some(value => !value)) {
    throw new TypeError("All Aether pre-execution pipeline dependencies are required.");
  }
  if (typeof taskExecutionService.execute !== "function"
    || typeof taskService.getIndependent !== "function"
    || typeof taskUnderstandingAbility.understand !== "function"
    || typeof taskAnalysisAbility.analyze !== "function"
    || typeof taskDecompositionAbility.decompose !== "function"
    || typeof executionPlanningAbility.plan !== "function"
    || typeof resourceResolutionAbility.resolve !== "function"
    || (resourceRequestService != null && typeof resourceRequestService.submitMissing !== "function")) {
    throw new TypeError("Aether task execution pipeline dependencies are invalid.");
  }

  return Object.freeze({
    async execute(input = {}) {
      const task = plain(await taskService.getIndependent({
        taskId: input.taskId,
        ownerUserId: input.ownerUserId,
      }));
      if (!task) problem("Task was not found.", "NOT_FOUND", 404);

      const requestId = input.requestId || null;
      const responseLanguage = input.responseLanguage || "auto";
      const userPreferences = input.userPreferences || {};
      const context = [
        input.additionalInstructions || "",
        compact({
          taskId: task.id,
          priority: task.priority ?? null,
          status: task.status ?? null,
          domain: task.domain_key ?? null,
        }, 2000),
      ].filter(Boolean).join("\n\n");
      const taskText = [task.title, task.description].filter(Boolean).join("\n\n");
      const report = async (progress, stage) => {
        try { await input.onProgress?.({ progress, stage }); } catch { /* Progress is non-critical. */ }
      };

      await report(3, "Aether: understanding task");
      const understanding = await taskUnderstandingAbility.understand({
        task: taskText, context, userPreferences, responseLanguage, requestId,
      });
      if (understanding?.analysis?.needsClarification) {
        problem(
          understanding.analysis.clarificationQuestion || "More information is required before execution.",
          "TASK_EXECUTION_CLARIFICATION_REQUIRED",
          409,
          { clarificationQuestion: understanding.analysis.clarificationQuestion || "", taskUnderstanding: understanding.analysis },
        );
      }

      await report(14, "Aether: analyzing requirements and risks");
      const analysisResult = await taskAnalysisAbility.analyze({
        task: taskText, understanding, context, responseLanguage, requestId,
      });
      const analysis = analysisResult.analysis;

      await report(27, "Aether: decomposing task");
      const decompositionResult = await taskDecompositionAbility.decompose({
        task: taskText, understanding, analysis, context, responseLanguage, requestId,
      });
      const decomposition = decompositionResult.decomposition;

      await report(40, "Aether: preparing execution plan");
      const planningResult = await executionPlanningAbility.plan({
        task: taskText,
        understanding,
        analysis,
        decomposition,
        context,
        userPreferences,
        responseLanguage,
        requestId,
      });
      const plan = planningResult.plan;
      if (plan.readiness === "BLOCKED") {
        problem("Aether cannot safely execute this task because the execution plan is blocked.", "AETHER_EXECUTION_PLAN_BLOCKED", 409, {
          executionPlan: plan,
        });
      }
      if (plan.readiness === "NEEDS_APPROVAL" || plan.approvalRequired === true) {
        problem("This task requires human approval before execution.", "AETHER_EXECUTION_APPROVAL_REQUIRED", 409, {
          approvalRequired: true,
          approvalReason: plan.approvalReason || null,
          executionPlan: plan,
        });
      }
      if (plan.readiness !== "READY") {
        problem("Aether execution plan did not reach READY state.", "AETHER_EXECUTION_PLAN_NOT_READY", 409, {
          executionPlan: plan,
        });
      }

      await report(53, "Aether: resolving configured resources");
      // Ability 02 and Ability 05 use different capability field names.
      // This explicit adapter keeps their contracts independent and aligned.
      const resolutionAnalysis = {
        ...analysis,
        requiredResourceCapabilities: analysis.requiredResources || [],
        requiredToolCapabilities: analysis.requiredTools || [],
        requiredUtilityCapabilities: analysis.requiredUtilities || [],
      };
      const resolution = await resourceResolutionAbility.resolve({
        taskId: task.id,
        ownerUserId: input.ownerUserId,
        analysis: resolutionAnalysis,
        decomposition,
        userPreferences,
        requestId,
      });
      if (resolution.readiness !== "READY") {
        const resourceRequestSubmission = resourceRequestService && resolution.resourceRequests?.length
          ? await resourceRequestService.submitMissing({ resourceResolution: resolution, task, ownerUserId: input.ownerUserId })
          : null;
        problem("Required resources are not available or verified. Aether has not started execution.", "AETHER_RESOURCE_RESOLUTION_BLOCKED", 409, {
          resourceResolution: resolution,
          resourceRequestSubmission,
          executionPlan: plan,
        });
      }

      await report(65, "Aether: executing through existing task execution service");
      const executionContext = [
        input.additionalInstructions || "",
        "AETHER EXECUTION PLAN (follow this plan; do not exceed original task scope):",
        compact(plan, 8000),
        "AETHER VERIFIED RESOURCE RESOLUTION:",
        compact(resolution, 4000),
        "AETHER TASK DECOMPOSITION:",
        compact(decomposition, 6000),
      ].filter(Boolean).join("\n\n").slice(0, 12000);

      const execution = await taskExecutionService.execute({
        ...input,
        additionalInstructions: executionContext,
      });
      await report(100, "Aether: existing task execution completed");

      if (execution && typeof execution === "object" && !Array.isArray(execution)) {
        return Object.freeze({
          ...execution,
          aetherPipeline: Object.freeze({
            version: 1,
            status: "EXECUTION_DELEGATED",
            stages: Object.freeze({
              understanding: "COMPLETED",
              analysis: "COMPLETED",
              decomposition: "COMPLETED",
              planning: "READY",
              resourceResolution: "READY",
              execution: "DELEGATED_TO_EXISTING_SERVICE",
              verification: "NOT_INTEGRATED",
              delivery: "EXISTING_RESPONSE",
              learning: "NOT_INTEGRATED",
            }),
            understanding: understanding.analysis,
            analysis,
            decomposition,
            plan,
            resourceResolution: resolution,
          }),
        });
      }
      return execution;
    },
  });
}
