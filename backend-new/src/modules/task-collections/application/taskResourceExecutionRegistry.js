const EXECUTABLE_RESOURCE_TYPES = new Set(["TOOL", "API", "LIBRARY", "KNOWLEDGE_SOURCE", "ENVIRONMENT", "INFRASTRUCTURE"]);
const AI_ROUTED_RESOURCE_TYPES = new Set(["AI_PROVIDER", "AI_MODEL", "AI_FUNCTIONALITY"]);
function normalizeType(value) { return String(value || "").trim().toUpperCase(); }
function normalizeKey(value) { return String(value || "").trim().toLowerCase(); }

/** Planning is read-only. It never invokes an adapter or performs an external action. */
export function createTaskResourceExecutionRegistry({ adapters = {} } = {}) {
  const adapterMap = new Map(Object.entries(adapters).map(([key, adapter]) => {
    const [type, ...parts] = key.split(":");
    const normalized = parts.length ? normalizeType(type) + ":" + normalizeKey(parts.join(":")) : normalizeType(type);
    return [normalized, adapter];
  }));
  return Object.freeze({
    async executeConfigured(assignments = [], { ownerUserId = null } = {}) {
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
          const result = await adapter.execute({ operation: base.operation, input, context: { ownerUserId } });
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
        const config = assignment.configuration_json || assignment.configurationJson || {};
        const execution = config && typeof config === "object" && !Array.isArray(config) ? config.execution : null;
        const enabled = execution?.enabled === true;
        const operation = String(execution?.operation || "").trim().toUpperCase() || null;
        const base = {
          assignmentId: assignment.id ?? null,
          resourceId: assignment.resource_id ?? assignment.resourceId ?? null,
          resourceType,
          resourceKey: resourceKey || null,
          displayName: assignment.display_name || assignment.displayName || resourceType,
          configured: Boolean(execution && typeof execution === "object"),
          executionEnabled: enabled,
          operation,
        };
        if (AI_ROUTED_RESOURCE_TYPES.has(resourceType)) {
          return Object.freeze({ ...base, adapterAvailable: false, handledBy: "AI_ROUTER", capabilities: [], state: "AI_ROUTER_MANAGED", executionAllowed: false, reason: "This resource is handled by the configured AI routing layer, not a direct resource adapter." });
        }
        if (!EXECUTABLE_RESOURCE_TYPES.has(resourceType)) {
          return Object.freeze({ ...base, adapterAvailable: false, capabilities: [], state: "UNSUPPORTED_RESOURCE_TYPE", executionAllowed: false, reason: "This resource type has no execution policy." });
        }
        const adapter = (resourceKey && adapterMap.get(resourceType + ":" + resourceKey)) || adapterMap.get(resourceType);
        const capabilities = Array.isArray(adapter?.capabilities) ? adapter.capabilities : [];
        if (!adapter || typeof adapter.execute !== "function") return Object.freeze({ ...base, adapterAvailable: false, adapterResourceKey: null, capabilities, state: "ADAPTER_UNAVAILABLE", executionAllowed: false, reason: "No execution adapter is registered for this resource." });
        if (!enabled) return Object.freeze({ ...base, adapterAvailable: true, adapterResourceKey: adapter?.resourceKey || null, capabilities, state: "DISABLED", executionAllowed: false, reason: "Enable execution in this task's resource configuration to allow adapter execution." });
        if (!operation) return Object.freeze({ ...base, adapterAvailable: true, adapterResourceKey: adapter?.resourceKey || null, capabilities, state: "OPERATION_REQUIRED", executionAllowed: false, reason: "Choose an operation supported by this resource adapter." });
        if (!capabilities.includes(operation)) return Object.freeze({ ...base, adapterAvailable: true, adapterResourceKey: adapter?.resourceKey || null, capabilities, state: "OPERATION_UNSUPPORTED", executionAllowed: false, reason: "The selected operation is not supported by this resource adapter." });
        return Object.freeze({ ...base, adapterAvailable: true, adapterResourceKey: adapter?.resourceKey || null, capabilities, state: "READY", executionAllowed: true, reason: "The adapter is registered and the configured operation is supported. Planning does not execute it." });
      });
    },
  });
}
