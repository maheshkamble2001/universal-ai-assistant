const EXECUTABLE_RESOURCE_TYPES = new Set(["TOOL", "API", "LIBRARY", "KNOWLEDGE_SOURCE", "ENVIRONMENT", "INFRASTRUCTURE", "AI_FUNCTIONALITY"]);
function normalizeType(value) { return String(value || "").trim().toUpperCase(); }
function normalizeKey(value) { return String(value || "").trim().toLowerCase(); }

/** Resource adapters are selected by RESOURCE_TYPE:resource_key, with type-level fallback. Planning never executes side effects. */
export function createTaskResourceExecutionRegistry({ adapters = {} } = {}) {
  const adapterMap = new Map(Object.entries(adapters).map(([key, adapter]) => {
    const [type, ...parts] = key.split(":");
    const normalized = parts.length ? normalizeType(type) + ":" + normalizeKey(parts.join(":")) : normalizeType(type);
    return [normalized, adapter];
  }));
  return Object.freeze({
    plan(assignments = []) {
      if (!Array.isArray(assignments)) throw new TypeError("Resource assignments must be an array.");
      return assignments.map((assignment) => {
        const resourceType = normalizeType(assignment.resource_type || assignment.resourceType);
        const resourceKey = normalizeKey(assignment.resource_key || assignment.resourceKey);
        const base = { assignmentId: assignment.id ?? null, resourceId: assignment.resource_id ?? assignment.resourceId ?? null, resourceType, resourceKey: resourceKey || null, displayName: assignment.display_name || assignment.displayName || resourceType };
        if (!EXECUTABLE_RESOURCE_TYPES.has(resourceType)) return Object.freeze({ ...base, state: "HANDLED_BY_AI_ROUTER", executionAllowed: false });
        const adapter = (resourceKey && adapterMap.get(resourceType + ":" + resourceKey)) || adapterMap.get(resourceType);
        return Object.freeze({ ...base, adapterAvailable: Boolean(adapter), adapterResourceKey: adapter?.resourceKey || null, capabilities: adapter?.capabilities || [], state: adapter ? "ADAPTER_REGISTERED_NOT_EXECUTED" : "PENDING_ADAPTER", executionAllowed: false, note: adapter ? "Adapter is registered; execution remains disabled until its approval and result contract is integrated." : "No execution adapter is registered for this resource." });
      });
    },
  });
}