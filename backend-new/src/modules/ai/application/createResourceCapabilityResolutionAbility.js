const SOURCES = new Set(["admin", "user", "task"]);
const RESOURCE_TYPES = new Set(["AI_PROVIDER", "AI_MODEL", "TOOL", "UTILITY", "KNOWLEDGE", "STORAGE", "DATA", "HUMAN", "OTHER"]);
const MAX_ITEMS = 40;

function fail(message, code, statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}
function text(value, label, max = 300, required = false) {
  if (value == null) {
    if (required) fail(`${label} is required.`, "RESOURCE_RESOLUTION_INPUT_INVALID");
    return "";
  }
  if (typeof value !== "string") fail(`${label} must be text.`, "RESOURCE_RESOLUTION_INPUT_INVALID");
  const result = value.trim();
  if (required && !result) fail(`${label} is required.`, "RESOURCE_RESOLUTION_INPUT_INVALID");
  if (result.length > max) fail(`${label} is too long.`, "RESOURCE_RESOLUTION_INPUT_INVALID");
  return result;
}
function list(value, label) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > MAX_ITEMS) fail(`${label} must be an array of at most ${MAX_ITEMS} items.`, "RESOURCE_RESOLUTION_INPUT_INVALID");
  return value.map(item => text(item, label, 300, true));
}
function normalized(value) { return String(value ?? "").trim().toLowerCase(); }
function capabilitySet(value) {
  if (!Array.isArray(value)) return [];
  return value.map(item => typeof item === "string" ? item.trim() : "").filter(Boolean);
}
function resourceRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const id = text(String(value.id ?? ""), "resource id", 120, true);
  const name = text(value.name, "resource name", 180, true);
  const source = normalized(value.source);
  if (!SOURCES.has(source)) return null;
  const type = String(value.type || "OTHER").trim().toUpperCase();
  if (!RESOURCE_TYPES.has(type)) return null;
  return Object.freeze({
    id, name, source, type,
    capabilities: Object.freeze(capabilitySet(value.capabilities)),
    enabled: value.enabled === true,
    tested: value.tested === true,
    status: text(value.status || "", "resource status", 80),
  });
}
function matchesCapability(resource, required) {
  const wanted = normalized(required);
  return resource.capabilities.some(capability => normalized(capability) === wanted);
}
function unique(values) { return [...new Set(values.map(value => value.trim()).filter(Boolean))]; }

/**
 * Resolves built-in Main AI capabilities separately from additional task resources.
 * Returns request descriptors for missing resources; persistence and execution belong
 * to their respective application services.
 */
export function createResourceCapabilityResolutionAbility({
  listAvailableResources,
  listInternalCapabilities = async () => [],
  checkProviderModel = null,
} = {}) {
  if (typeof listAvailableResources !== "function") throw new TypeError("A resource catalog resolver is required.");
  if (typeof listInternalCapabilities !== "function") throw new TypeError("listInternalCapabilities must be a function.");
  if (checkProviderModel != null && typeof checkProviderModel !== "function") throw new TypeError("checkProviderModel must be a function.");

  return Object.freeze({
    async resolve({ taskId = null, ownerUserId = null, analysis, decomposition, userPreferences = {}, requestId = null, onProgress = null } = {}) {
      if (!analysis || typeof analysis !== "object" || !Array.isArray(analysis.requiredResourceCapabilities)
        || !Array.isArray(analysis.requiredToolCapabilities) || !Array.isArray(analysis.requiredUtilityCapabilities)) {
        fail("A valid Task Analysis with resource, tool and utility capability requirements is required.", "RESOURCE_RESOLUTION_ANALYSIS_REQUIRED");
      }
      if (!decomposition || typeof decomposition !== "object" || !Array.isArray(decomposition.subtasks) || !decomposition.subtasks.length) {
        fail("A valid Task Decomposition is required.", "RESOURCE_RESOLUTION_DECOMPOSITION_REQUIRED");
      }

      const preferences = userPreferences && typeof userPreferences === "object" && !Array.isArray(userPreferences) ? userPreferences : {};
      const requestedResources = list(preferences.resources, "selected resource");
      const explicitResourceChoice = requestedResources.length > 0;
      const report = async (progress, stage) => { try { await onProgress?.({ progress, stage }); } catch { /* Telemetry is non-critical. */ } };
      await report(5, "Loading Main AI capabilities and task resources");

      const [rawCatalog, rawInternalCapabilities] = await Promise.all([
        listAvailableResources({ taskId, ownerUserId, requestId }),
        listInternalCapabilities({ taskId, ownerUserId, requestId }),
      ]);
      if (!Array.isArray(rawCatalog) || rawCatalog.length > 500) fail("Resource catalog response is invalid.", "RESOURCE_RESOLUTION_CATALOG_INVALID", 502);
      if (!Array.isArray(rawInternalCapabilities) || rawInternalCapabilities.length > 200) fail("Main AI capability response is invalid.", "RESOURCE_RESOLUTION_INTERNAL_CAPABILITIES_INVALID", 502);

      const catalog = rawCatalog.map(resourceRecord).filter(Boolean);
      const internalCapabilities = unique(rawInternalCapabilities
        .map(value => typeof value === "string" ? value : value?.capability)
        .filter(value => typeof value === "string")
        .map(value => value.trim()));
      const internalCapabilitySet = new Set(internalCapabilities.map(normalized));
      const requestedKeys = new Set(requestedResources.map(normalized));
      const selected = explicitResourceChoice
        ? catalog.filter(item => requestedKeys.has(normalized(item.id)) || requestedKeys.has(normalized(item.name)))
        : catalog.filter(item => item.source === "task" || item.source === "admin");
      const missingSelections = explicitResourceChoice
        ? requestedResources.filter(value => !catalog.some(item => normalized(item.id) === normalized(value) || normalized(item.name) === normalized(value)))
        : [];

      await report(30, "Matching built-in capabilities and additional resources");
      const requirements = [
        ...unique(analysis.requiredResourceCapabilities).map(capability => ({ capability, type: "RESOURCE" })),
        ...unique(analysis.requiredToolCapabilities).map(capability => ({ capability, type: "TOOL" })),
        ...unique(analysis.requiredUtilityCapabilities).map(capability => ({ capability, type: "UTILITY" })),
      ];
      const resolved = [];
      const gaps = [];
      const resourceRequests = [];
      const internalResolved = [];

      for (const requirement of requirements) {
        const internalMatch = requirement.type === "UTILITY" && internalCapabilitySet.has(normalized(requirement.capability));
        if (internalMatch) {
          const entry = Object.freeze({ capability: requirement.capability, requirementType: requirement.type, source: "MAIN_AI_CORE", status: "AVAILABLE" });
          internalResolved.push(entry);
          resolved.push(Object.freeze({ capability: requirement.capability, requirementType: requirement.type, resources: Object.freeze([]), status: "RESOLVED_INTERNAL", source: "MAIN_AI_CORE" }));
          continue;
        }

        const eligible = selected.filter(item => {
          const typeMatches = requirement.type === "TOOL" ? item.type === "TOOL"
            : requirement.type === "UTILITY" ? item.type === "UTILITY"
              : item.type !== "TOOL" && item.type !== "UTILITY";
          return typeMatches && matchesCapability(item, requirement.capability);
        });
        const usable = eligible.filter(item => item.enabled && item.tested
          && (!item.status || ["ready", "available"].includes(normalized(item.status))));
        if (usable.length) {
          const ordered = explicitResourceChoice
            ? usable
            : [...usable.filter(item => item.source === "task"), ...usable.filter(item => item.source === "admin")];
          resolved.push(Object.freeze({
            capability: requirement.capability,
            requirementType: requirement.type,
            resources: Object.freeze(ordered.map(item => Object.freeze({ id: item.id, name: item.name, type: item.type, source: item.source }))),
            status: "RESOLVED",
          }));
        } else {
          const reason = eligible.length ? "RESOURCE_NOT_ENABLED_AND_TESTED"
            : explicitResourceChoice ? "NOT_IN_USER_SELECTION" : "NO_TASK_ASSIGNED_RESOURCE_MATCH";
          const gap = Object.freeze({ capability: requirement.capability, requirementType: requirement.type, reason });
          gaps.push(gap);
          resourceRequests.push(Object.freeze({
            requestType: "RESOURCE_COLLECTION",
            capability: requirement.capability,
            resourceType: requirement.type,
            reason,
            status: "REQUEST_REQUIRED",
            taskId,
          }));
          resolved.push(Object.freeze({ capability: requirement.capability, requirementType: requirement.type, resources: Object.freeze([]), status: "MISSING" }));
        }
      }

      const providerPreference = preferences.providerId || preferences.provider_id || null;
      const modelPreference = preferences.modelKey || preferences.model_key || null;
      let providerModel = Object.freeze({ requested: Boolean(providerPreference || modelPreference), status: "NOT_REQUESTED", providerId: null, modelKey: null, reason: null });
      if (providerPreference || modelPreference) {
        if (!providerPreference || !modelPreference) {
          providerModel = Object.freeze({ requested: true, status: "INCOMPLETE_SELECTION", providerId: providerPreference, modelKey: modelPreference, reason: "PROVIDER_AND_MODEL_REQUIRED" });
        } else if (!checkProviderModel) {
          providerModel = Object.freeze({ requested: true, status: "UNVERIFIED", providerId: text(providerPreference, "providerId", 120, true), modelKey: text(modelPreference, "modelKey", 180, true), reason: "PROVIDER_MODEL_CHECK_NOT_CONFIGURED" });
        } else {
          const check = await checkProviderModel({ providerId: providerPreference, modelKey: modelPreference, ownerUserId, taskId });
          providerModel = Object.freeze({
            requested: true,
            status: check?.available === true && check?.enabled === true && check?.tested === true ? "AVAILABLE" : "UNAVAILABLE",
            providerId: text(providerPreference, "providerId", 120, true),
            modelKey: text(modelPreference, "modelKey", 180, true),
            reason: check?.available === true && check?.enabled === true && check?.tested === true ? null : text(check?.reason || "PROVIDER_MODEL_NOT_ENABLED_AND_TESTED", "provider model reason", 180),
          });
        }
      }
      if (providerModel.status === "UNAVAILABLE" || providerModel.status === "UNVERIFIED" || providerModel.status === "INCOMPLETE_SELECTION") {
        const reason = providerModel.reason;
        gaps.push(Object.freeze({ capability: "user-selected-provider-model", requirementType: "AI_MODEL", reason }));
        resourceRequests.push(Object.freeze({
          requestType: "RESOURCE_COLLECTION",
          capability: "user-selected-provider-model",
          resourceType: "AI_MODEL",
          providerId: providerModel.providerId,
          modelKey: providerModel.modelKey,
          reason,
          status: "REQUEST_REQUIRED",
          taskId,
        }));
      }
      for (const value of missingSelections) {
        const gap = Object.freeze({ capability: value, requirementType: "USER_SELECTION", reason: "USER_SELECTED_RESOURCE_NOT_FOUND" });
        gaps.push(gap);
        resourceRequests.push(Object.freeze({ requestType: "RESOURCE_COLLECTION", capability: value, resourceType: "OTHER", reason: gap.reason, status: "REQUEST_REQUIRED", taskId }));
      }

      const subtaskResults = decomposition.subtasks.map(subtask => {
        const needed = [
          ...list(subtask.requiredResources, "subtask resource"),
          ...list(subtask.requiredTools, "subtask tool"),
          ...list(subtask.requiredUtilities, "subtask utility"),
        ];
        return Object.freeze({
          subtaskId: text(subtask.id, "subtask id", 40, true),
          requirements: Object.freeze(needed.map(capability => {
            const match = resolved.find(item => normalized(item.capability) === normalized(capability));
            return Object.freeze({ capability, status: match?.status || "UNRESOLVED", resourceIds: match?.resources.map(resource => resource.id) || [] });
          })),
        });
      });

      const ready = gaps.length === 0;
      await report(95, "Resource capability resolution complete");
      return Object.freeze({
        resolved: true,
        readiness: ready ? "READY" : "BLOCKED",
        selectionPolicy: explicitResourceChoice ? "USER_SELECTED_RESOURCES" : "TASK_ATTACHED_RESOURCES_FIRST",
        internalCapabilities: Object.freeze(internalResolved),
        resourceRequests: Object.freeze(resourceRequests),
        catalogCount: catalog.length,
        matchedRequirements: resolved.filter(item => item.status === "RESOLVED" || item.status === "RESOLVED_INTERNAL").length,
        missingRequirements: gaps.length,
        requirements: Object.freeze(resolved),
        subtasks: Object.freeze(subtaskResults),
        providerModel,
        gaps: Object.freeze(gaps),
        policy: Object.freeze({
          resourcesInvoked: false,
          resourceRequestsPersisted: false,
          credentialsExposed: false,
          automaticProviderFallback: false,
          approvalGranted: false,
        }),
      });
    },
  });
}
