function plain(row) {
  return row?.get ? row.get({ plain: true }) : row;
}

function problem(message, code, statusCode = 409, details = {}) {
  throw Object.assign(new Error(message), { code, statusCode, ...details });
}

/**
 * Runs Task Understanding before the existing execution service is allowed to
 * execute assigned resources or invoke the task's execution model.
 */
export function createTaskUnderstandingExecutionService({
  taskExecutionService,
  taskService,
  taskUnderstandingAbility,
} = {}) {
  if (!taskExecutionService || !taskService || !taskUnderstandingAbility) {
    throw new TypeError("Task execution, task and task understanding services are required.");
  }
  if (typeof taskExecutionService.execute !== "function"
    || typeof taskService.getIndependent !== "function"
    || typeof taskUnderstandingAbility.understand !== "function") {
    throw new TypeError("Task understanding execution dependencies are invalid.");
  }

  return Object.freeze({
    ...taskExecutionService,
    async execute(input = {}) {
      const taskId = input.taskId;
      const ownerUserId = input.ownerUserId;
      const task = plain(await taskService.getIndependent({ taskId, ownerUserId }));
      if (!task) problem("Task was not found.", "NOT_FOUND", 404);

      const understanding = await taskUnderstandingAbility.understand({
        task: [task.title, task.description].filter(Boolean).join("\n\n"),
        context: JSON.stringify({
          taskId: task.id,
          priority: task.priority ?? null,
          status: task.status ?? null,
          domain: task.domain_key ?? null,
          additionalInstructions: input.additionalInstructions || "",
        }),
        userPreferences: input.userPreferences || {},
        responseLanguage: input.responseLanguage || "auto",
        requestId: input.requestId || null,
      });

      if (understanding.analysis.needsClarification) {
        problem(
          understanding.analysis.clarificationQuestion,
          "TASK_EXECUTION_CLARIFICATION_REQUIRED",
          409,
          { clarificationQuestion: understanding.analysis.clarificationQuestion, taskUnderstanding: understanding.analysis },
        );
      }

      const understandingContext = [
        input.additionalInstructions || "",
        "AETHER TASK UNDERSTANDING (analysis only; follow the original task and safety rules):",
        JSON.stringify(understanding.analysis),
        "USER EXECUTION PREFERENCES (preserve these for planning/routing; do not claim a preference was fulfilled unless the runtime confirms it):",
        JSON.stringify(understanding.userPreferences),
      ].filter(Boolean).join("\n\n");

      return taskExecutionService.execute({
        ...input,
        additionalInstructions: understandingContext.slice(0, 10000),
      });
    },
  });
}
