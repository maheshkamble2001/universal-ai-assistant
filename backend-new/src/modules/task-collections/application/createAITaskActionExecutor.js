import {
  evaluateTaskAutonomy,
  getAITaskActionPermission,
} from "../domain/taskAutonomyPolicy.js";

function fail(message, code, statusCode) {
  throw Object.assign(new Error(message), { code, statusCode });
}

function normalizeAction(value) {
  return typeof value === "string" ? value.trim().toUpperCase() : "";
}

/**
 * Executes only structured AI task actions. The authenticated actor is supplied
 * by the API/runtime, never by the model output. Settings, RBAC and audit are
 * checked server-side for every action.
 *
 * Required dependencies:
 * - taskService: existing owner-scoped task CRUD service
 * - authorizationService.hasPermission(actor, permission)
 * - autonomySettingsRepository.getForUser(userId)
 * - auditRepository.record(event)
 */
export function createAITaskActionExecutor({
  taskService,
  authorizationService,
  autonomySettingsRepository,
  auditRepository,
  logger = null,
} = {}) {
  if (!taskService || !["create", "update", "archive"].every(key => typeof taskService[key] === "function")) {
    throw new TypeError("Task service with create, update and archive methods is required.");
  }
  if (!authorizationService || typeof authorizationService.hasPermission !== "function") {
    throw new TypeError("Authorization service is required.");
  }
  if (!autonomySettingsRepository || typeof autonomySettingsRepository.getForUser !== "function") {
    throw new TypeError("User autonomy settings repository is required; AI execution must fail closed without settings.");
  }
  if (!auditRepository || typeof auditRepository.record !== "function") {
    throw new TypeError("A durable task AI audit repository is required.");
  }

  async function writeAudit(event) {
    // An intent audit must be persisted before any task mutation is attempted.
    await auditRepository.record(Object.freeze(event));
  }

  return Object.freeze({
    async execute({ action, actor, collectionId, taskId, input = {}, requestId = null } = {}) {
      const safeAction = normalizeAction(action);
      const userId = Number(actor?.userId);
      if (!Number.isSafeInteger(userId) || userId <= 0) {
        fail("An authenticated user is required for AI task actions.", "AUTHENTICATION_REQUIRED", 401);
      }
      const permission = getAITaskActionPermission(safeAction);
      if (!permission) fail("Unsupported AI task action.", "AI_TASK_ACTION_INVALID", 400);

      const settings = await autonomySettingsRepository.getForUser(userId);
      const permitted = await authorizationService.hasPermission(actor, permission);
      const decision = evaluateTaskAutonomy({ action: safeAction, settings, hasPermission: permitted });
      if (!decision.allowed) {
        fail(decision.message, decision.code, decision.code === "AI_TASK_PERMISSION_DENIED" ? 403 : 409);
      }

      const safeCollectionId = Number(collectionId);
      const safeTaskId = taskId == null ? null : Number(taskId);
      if (!Number.isSafeInteger(safeCollectionId) || safeCollectionId <= 0) {
        fail("A valid collectionId is required.", "VALIDATION_ERROR", 400);
      }
      if (safeAction !== "CREATE" && (!Number.isSafeInteger(safeTaskId) || safeTaskId <= 0)) {
        fail("A valid taskId is required for this action.", "VALIDATION_ERROR", 400);
      }
      if (safeAction === "CREATE" && (!input || typeof input !== "object" || Array.isArray(input))) {
        fail("Task input must be an object.", "VALIDATION_ERROR", 400);
      }

      const auditBase = {
        actorUserId: userId,
        collectionId: safeCollectionId,
        taskId: safeTaskId,
        action: safeAction,
        source: "AI_AUTONOMOUS",
        requestId: typeof requestId === "string" ? requestId.slice(0, 120) : null,
        permission,
      };

      await writeAudit({ ...auditBase, outcome: "ATTEMPTED", occurredAt: new Date().toISOString() });

      try {
        let result;
        if (safeAction === "CREATE") {
          result = await taskService.create({
            collectionId: safeCollectionId,
            ownerUserId: userId,
            input: { ...input, source: "AI" },
          });
        } else if (safeAction === "UPDATE") {
          result = await taskService.update({
            collectionId: safeCollectionId,
            taskId: safeTaskId,
            ownerUserId: userId,
            input: { ...input, source: "AI" },
          });
        } else {
          // DELETE is intentionally implemented as the existing soft-archive operation.
          result = await taskService.archive({
            collectionId: safeCollectionId,
            taskId: safeTaskId,
            ownerUserId: userId,
          });
        }

        try {
          await writeAudit({
            ...auditBase,
            taskId: Number(result?.id) || safeTaskId,
            outcome: "SUCCEEDED",
            occurredAt: new Date().toISOString(),
          });
        } catch (auditError) {
          // The intent event is already durable; alert operators if the outcome event fails.
          logger?.error?.("task.ai_autonomy.outcome_audit_failed", {
            code: auditError?.code || "AUDIT_WRITE_FAILED",
            actorUserId: userId,
            collectionId: safeCollectionId,
            action: safeAction,
          });
        }
        return Object.freeze({ action: safeAction, executed: true, data: result });
      } catch (error) {
        try {
          await writeAudit({
            ...auditBase,
            outcome: "FAILED",
            errorCode: error?.code || "TASK_ACTION_FAILED",
            occurredAt: new Date().toISOString(),
          });
        } catch (auditError) {
          logger?.error?.("task.ai_autonomy.failure_audit_failed", {
            code: auditError?.code || "AUDIT_WRITE_FAILED",
            actorUserId: userId,
            collectionId: safeCollectionId,
            action: safeAction,
          });
        }
        throw error;
      }
    },
  });
}
