const EXECUTABLE_RESOURCE_TYPES = new Set([
  "TOOL", "API", "LIBRARY", "KNOWLEDGE_SOURCE", "ENVIRONMENT", "INFRASTRUCTURE", "AI_FUNCTIONALITY",
]);

function normalizeType(value) {
  return String(value || "").trim().toUpperCase();
}

/**
 * Builds a truthful execution plan for task-assigned resources.
 * This layer does not execute external side effects. Concrete adapters must
 * be injected explicitly by the host runtime in a later integration step.
 */
export function createTaskResourceExecutionRegistry({ adapters = {} } = {}) {
  const adapterMap = new Map(Object.entries(adapters).map(([type, adapter]) => [normalizeType(type), adapter]));

  return Object.freeze({
    plan(assignments = []) {
      if (!Array.isArray(assignments)) throw new TypeError("Resource assignments must be an array.");
      return assignments.map((assignment) => {
        const resourceType = normalizeType(assignment.resource_type || assignment.resourceType);
        if (!EXECUTABLE_RESOURCE_TYPES.has(resourceType)) {
          return Object.freeze({
            assignmentId: assignment.id ?? null,
            resourceId: assignment.resource_id ?? assignment.resourceId ?? null,
            resourceType,
            displayName: assignment.display_name || assignment.displayName || resourceType,
            state: "HANDLED_BY_AI_ROUTER",
            executionAllowed: false,
          });
        }
        const adapter = adapterMap.get(resourceType);
        return Object.freeze({
          assignmentId: assignment.id ?? null,
          resourceId: assignment.resource_id ?? assignment.resourceId ?? null,
          resourceType,
          displayName: assignment.display_name || assignment.displayName || resourceType,
          adapterAvailable: Boolean(adapter),
          state: adapter ? "ADAPTER_REGISTERED_NOT_EXECUTED" : "PENDING_ADAPTER",
          executionAllowed: false,
          note: adapter
            ? "Adapter is registered; execution remains disabled until its approval and result contract is integrated."
            : "No execution adapter is registered for this resource type.",
        });
      });
    },
  });
}
