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
    async executeConfigured(assignments = []) {
      if (!Array.isArray(assignments)) throw new TypeError("Resource assignments must be an array.");
      const outcomes = [];
      let totalResultBytes = 0;
      for (const assignment of assignments) {
        const resourceType = normalizeType(assignment.resource_type || assignment.resourceType);
        const resourceKey = normalizeKey(assignment.resource_key || assignment.resourceKey);
        const config = assignment.configuration_json || assignment.configurationJson || {};
        const execution = config && typeof config === "object" && !Array.isArray(config) ? config.execution : null;
        if (execution?.enabled !== true) continue;
        const base = { assignmentId: assignment.id ?? null, resourceType, resourceKey: resourceKey || null, operation: String(execution.operation || "").trim().toUpperCase() };
        const adapter = (resourceKey && adapterMap.get(resourceType + ":" + resourceKey)) || adapterMap.get(resourceType);
        if (!adapter || typeof adapter.execute !== "function") { outcomes.push({ ...base, status: "SKIPPED", code: "RESOURCE_ADAPTER_UNAVAILABLE" }); continue; }
        if (!base.operation || !Array.isArray(adapter.capabilities) || !adapter.capabilities.includes(base.operation)) { outcomes.push({ ...base, status: "REJECTED", code: "RESOURCE_OPERATION_NOT_ALLOWED" }); continue; }
        const input = execution.input && typeof execution.input === "object" && !Array.isArray(execution.input) ? execution.input : {};
        try {
          const result = await adapter.execute({ operation: base.operation, input });
          const serialized = JSON.stringify(result ?? null);
          const resultBytes = Buffer.byteLength(serialized, "utf8");
          if (resultBytes > 100_000 || totalResultBytes + resultBytes > 100_000) { outcomes.push({ ...base, status: "FAILED", code: "RESOURCE_RESULT_TOO_LARGE" }); continue; }
          totalResultBytes += resultBytes;
          outcomes.push({ ...base, status: "SUCCEEDED", result: result ?? null });
        } catch (error) {
          outcomes.push({ ...base, status: "FAILED", code: error?.code || "RESOURCE_EXECUTION_FAILED" });
        }
      }
      return outcomes;
    },
    plan(assignments = []) {
      if (!Array.isArray(assignments)) throw new TypeError("Resource assignments must be an array.");
      return assignments.map((assignment) => {
        const resourceType = normalizeType(assignment.resource_type || assignment.resourceType);
        const resourceKey = normalizeKey(assignment.resource_key || assignment.resourceKey);
        const base = { assignmentId: assignment.id ?? null, resourceId: assignment.resource_id ?? assignment.resourceId ?? null, resourceType, resourceKey: resourceKey || null, displayName: assignment.display_name || assignment.displayName || resourceType };
        if (!EXECUTABLE_RESOURCE_TYPES.has(resourceType)) return Object.freeze({ ...base, state: "HANDLED_BY_AI_ROUTER", executionAllowed: false });
        const adapter = (resourceKey && adapterMap.get(resourceType + ":" + resourceKey)) || adapterMap.get(resourceType);
        return Object.freeze({ ...base, adapterAvailable: Boolean(adapter), adapterResourceKey: adapter?.resourceKey || null, capabilities: adapter?.capabilities || [], state: adapter ? "ADAPTER_REGISTERED_NOT_EXECUTED" : "PENDING_ADAPTER", executionAllowed: false, note: adapter ? "Adapter is registered. Actual execution requires an explicitly enabled operation in this resource assignment configuration." : "No execution adapter is registered for this resource." });
      });
    },
  });
}