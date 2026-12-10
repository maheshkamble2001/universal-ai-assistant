export const AI_TASK_ACTIONS = Object.freeze(["CREATE", "UPDATE", "DELETE"]);

const ACTION_PERMISSION = Object.freeze({
  CREATE: "tasks.ai.create",
  UPDATE: "tasks.ai.update",
  DELETE: "tasks.ai.delete",
});

function deny(code, message) {
  return Object.freeze({ allowed: false, code, message, permission: null });
}

/**
 * AI autonomy is opt-in and deny-by-default.
 * An action requires both the user's explicit autonomy setting and its RBAC permission.
 * DELETE is always a soft archive through the task service, never a hard database delete.
 */
export function evaluateTaskAutonomy({ action, settings, hasPermission = false } = {}) {
  const safeAction = typeof action === "string" ? action.trim().toUpperCase() : "";
  if (!AI_TASK_ACTIONS.includes(safeAction)) {
    return deny("AI_TASK_ACTION_INVALID", "This AI task action is not supported.");
  }

  if (!settings || settings.enabled !== true) {
    return deny("AI_AUTONOMY_DISABLED", "AI autonomous task management is disabled for this user.");
  }

  const actionSettings = settings.actions && typeof settings.actions === "object"
    ? settings.actions
    : {};

  if (actionSettings[safeAction.toLowerCase()] !== true) {
    return deny("AI_TASK_ACTION_NOT_ALLOWED", `AI is not allowed to ${safeAction.toLowerCase()} tasks.`);
  }

  if (actionSettings[safeAction.toLowerCase() + "RequiresConfirmation"] === true) {
    return deny("AI_TASK_CONFIRMATION_REQUIRED", "This action requires user confirmation and cannot run autonomously.");
  }

  if (hasPermission !== true) {
    return deny("AI_TASK_PERMISSION_DENIED", "The signed-in user does not have permission for this AI task action.");
  }

  return Object.freeze({
    allowed: true,
    code: "AI_TASK_ACTION_ALLOWED",
    message: "The AI task action is permitted.",
    permission: ACTION_PERMISSION[safeAction],
    action: safeAction,
  });
}

export function getAITaskActionPermission(action) {
  const safeAction = typeof action === "string" ? action.trim().toUpperCase() : "";
  return ACTION_PERMISSION[safeAction] ?? null;
}
