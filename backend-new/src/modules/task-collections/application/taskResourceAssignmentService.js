const RESOURCE_TYPES = new Set([
  "AI_PROVIDER", "AI_MODEL", "AI_FUNCTIONALITY", "TOOL", "API", "LIBRARY",
  "KNOWLEDGE_SOURCE", "ENVIRONMENT", "INFRASTRUCTURE",
]);

function fail(message, code, statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}
function plain(row) { return row?.toJSON ? row.toJSON() : row; }
function isMissingResourceTable(error) { return error?.original?.code === "42P01" || error?.parent?.code === "42P01" || error?.code === "42P01" || /relation ["\\']task_resource_assignments["\\'] does not exist/i.test(String(error?.message || "")); }
function positiveId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) fail(`A valid ${label} is required.`, "INVALID_ID");
  return id;
}
function cleanText(value, label, max = 180) {
  const text = String(value ?? "").trim();
  if (!text || text.length > max) fail(`${label} is required and must be at most ${max} characters.`, "INVALID_RESOURCE_INPUT");
  return text;
}
function safeConfig(value) {
  if (value === undefined || value === null) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("configuration must be a JSON object.", "INVALID_RESOURCE_CONFIGURATION");
  return value;
}

export function createTaskResourceAssignmentService({ Task, TaskResourceAssignment, TaskResource = null, runtimeModelMapping = null, resourceSharingPolicy = null } = {}) {
  if (!Task || !TaskResourceAssignment) throw new TypeError("Task and TaskResourceAssignment models are required.");

  async function resolveTaskResource({ resourceId, resourceType, ownerUserId }) {
    if (!TaskResource) return null;
    const id = positiveId(resourceId, "resource id");
    const ownResource = await TaskResource.findOne({ where: {
      id, owner_user_id: ownerUserId, resource_type: resourceType, status: "ACTIVE", archived_at: null,
    } });
    if (ownResource) return { resource: plain(ownResource), source: "USER" };
    if (!resourceSharingPolicy || typeof resourceSharingPolicy.resolveForTask !== "function") return null;
    const shared = await resourceSharingPolicy.resolveForTask({ resourceId: id, resourceType, taskOwnerUserId: ownerUserId });
    if (!shared || !shared.resource) return null;
    const resource = plain(shared.resource);
    if (Number(resource.id) !== id || String(resource.resource_type).toUpperCase() !== resourceType ||
        resource.status !== "ACTIVE" || resource.archived_at != null ||
        !Number.isSafeInteger(Number(resource.owner_user_id)) || Number(resource.owner_user_id) < 1 ||
        Number(resource.owner_user_id) === ownerUserId || shared.source !== "ADMIN") return null;
    return { resource, source: "ADMIN" };
  }

  async function ownedTask(taskId, ownerUserId) {
    const task = await Task.findOne({ where: { id: positiveId(taskId, "task id"), owner_user_id: positiveId(ownerUserId, "user id"), archived_at: null } });
    if (!task) fail("Task was not found.", "TASK_NOT_FOUND", 404);
    return plain(task);
  }

  return Object.freeze({
    async listAvailableAIModels() {
      if (!runtimeModelMapping || typeof runtimeModelMapping.getSummary !== "function") return [];
      const summary = await runtimeModelMapping.getSummary();
      return (summary.mappings || []).filter((item) => item.eligible).map((item) => ({
        providerId: item.providerId, providerName: item.providerName, modelId: item.modelId,
        modelKey: item.modelKey, displayName: item.displayName, capability: item.capability,
      }));
    },

    async list({ ownerUserId, taskId } = {}) {
      const owner = positiveId(ownerUserId, "user id");
      const task = await ownedTask(taskId, owner);
      try {
        const rows = await TaskResourceAssignment.findAll({
          where: { owner_user_id: owner, task_id: task.id, status: "ACTIVE", archived_at: null },
          order: [["is_primary", "DESC"], ["resource_type", "ASC"], ["created_at", "ASC"]],
        });
        return rows.map(plain);
      } catch (error) {
        if (isMissingResourceTable(error)) return [];
        throw error;
      }
    },

    async create({ ownerUserId, taskId, input = {} } = {}) {
      const owner = positiveId(ownerUserId, "user id");
      const task = await ownedTask(taskId, owner);
      const resourceType = cleanText(input.resourceType, "resourceType", 40).toUpperCase();
      if (!RESOURCE_TYPES.has(resourceType)) fail("Unsupported resource type.", "RESOURCE_TYPE_UNSUPPORTED");
      let catalogResource = null;
      if (resourceType !== "AI_MODEL") {
        if (!TaskResource || !input.resourceId) fail("Choose a resource from the Resource Library before assigning it.", "RESOURCE_CATALOG_ITEM_REQUIRED");
        const resolved = await resolveTaskResource({ resourceId: input.resourceId, resourceType, ownerUserId: owner });
        if (!resolved) fail("The selected resource is unavailable or is not shared with this task owner.", "RESOURCE_CATALOG_ITEM_NOT_FOUND", 404);
        catalogResource = resolved.resource;
        var resourceSource = resolved.source;
      }
      const resourceKey = catalogResource ? catalogResource.resource_key : cleanText(input.resourceKey, "resourceKey", 240);
      const displayName = catalogResource ? catalogResource.display_name : String(input.displayName ?? resourceKey).trim().slice(0, 240);
      const providerSlug = input.providerSlug ? cleanText(input.providerSlug, "providerSlug", 100).toLowerCase() : null;
      const modelKey = input.modelKey ? cleanText(input.modelKey, "modelKey", 180) : null;
      if (resourceType === "AI_MODEL" && (!providerSlug || !modelKey)) fail("AI_MODEL assignments require providerSlug and modelKey.", "AI_MODEL_ASSIGNMENT_INCOMPLETE");
      if (resourceType !== "AI_MODEL" && (providerSlug || modelKey)) fail("providerSlug and modelKey are only valid for AI_MODEL assignments.", "AI_MODEL_FIELDS_NOT_ALLOWED");
      if (resourceType === "AI_MODEL" && runtimeModelMapping) {
        const eligible = await runtimeModelMapping.resolveEligibleModels();
        if (!eligible.some((item) => String(item.providerId).toLowerCase() === providerSlug && String(item.modelKey) === modelKey)) {
          fail("The selected AI model is not enabled, successfully tested, and mapped to a runtime adapter.", "AI_MODEL_NOT_ELIGIBLE", 409);
        }
      }
      const now = new Date().toISOString();
      const isPrimary = input.isPrimary === true;
      if (isPrimary) await TaskResourceAssignment.update({ is_primary: false, updated_at: now }, {
        where: { owner_user_id: owner, task_id: task.id, resource_type: resourceType, status: "ACTIVE", archived_at: null },
      });
      const assignmentConfiguration = {
        ...safeConfig(catalogResource?.configuration_json || {}),
        ...safeConfig(input.configuration),
      };
      delete assignmentConfiguration.aetherResourceProvenance;
      const row = await TaskResourceAssignment.create({
        owner_user_id: owner, task_id: task.id, ...(catalogResource ? { resource_id: catalogResource.id } : {}),
        resource_type: resourceType, resource_key: resourceKey, display_name: displayName,
        provider_slug: providerSlug, model_key: modelKey, is_primary: isPrimary,
        configuration_json: {
          ...assignmentConfiguration,
          ...(catalogResource ? { aetherResourceProvenance: { source: resourceSource || "USER", catalogOwnerUserId: Number(catalogResource.owner_user_id), assignedByUserId: owner } } : {}),
        },
        status: "ACTIVE", created_at: now, updated_at: now, archived_at: null,
      });
      return plain(row);
    },

    async updateConfiguration({ ownerUserId, taskId, assignmentId, configuration } = {}) {
      const owner = positiveId(ownerUserId, "user id");
      const task = await ownedTask(taskId, owner);
      const config = safeConfig(configuration);
      delete config.aetherResourceProvenance;
      const row = await TaskResourceAssignment.findOne({ where: {
        id: positiveId(assignmentId, "assignment id"), owner_user_id: owner,
        task_id: task.id, status: "ACTIVE", archived_at: null,
      } });
      if (!row) fail("Active task resource assignment was not found.", "TASK_RESOURCE_ASSIGNMENT_NOT_FOUND", 404);
      const provenance = row.configuration_json?.aetherResourceProvenance;
      await row.update({
        configuration_json: { ...config, ...(provenance ? { aetherResourceProvenance: provenance } : {}) },
        updated_at: new Date().toISOString(),
      });
      return plain(row);
    },

    async archive({ ownerUserId, taskId, assignmentId } = {}) {
      const owner = positiveId(ownerUserId, "user id");
      const task = await ownedTask(taskId, owner);
      const row = await TaskResourceAssignment.findOne({ where: {
        id: positiveId(assignmentId, "assignment id"), owner_user_id: owner,
        task_id: task.id, status: "ACTIVE", archived_at: null,
      } });
      if (!row) fail("Active task resource assignment was not found.", "TASK_RESOURCE_ASSIGNMENT_NOT_FOUND", 404);
      const now = new Date().toISOString();
      await row.update({ status: "ARCHIVED", is_primary: false, archived_at: now, updated_at: now });
      return plain(row);
    },

    async listAvailableCapabilities({ ownerUserId, taskId } = {}) {
      const owner = positiveId(ownerUserId, "user id");
      const assignments = await this.list({ ownerUserId: owner, taskId });
      if (!assignments.length) return [];
      const resourceIds = [...new Set(assignments.map(item => Number(item.resource_id)).filter(id => Number.isSafeInteger(id) && id > 0))];
      const catalogRows = TaskResource && resourceIds.length
        ? await TaskResource.findAll({ where: {
            id: resourceIds, status: "ACTIVE", archived_at: null,
          } })
        : [];
      const catalogById = new Map(catalogRows.map(row => {
        const item = plain(row);
        return [String(item.id), item];
      }));
      return Promise.all(assignments.map(async assignment => {
        let resource = catalogById.get(String(assignment.resource_id)) || null;
        if (assignment.resource_id != null && !resource) return null;
        const provenance = assignment.configuration_json?.aetherResourceProvenance || null;
        const expectedCatalogOwner = provenance?.source === "ADMIN"
          ? Number(provenance.catalogOwnerUserId) : owner;
        if (resource && Number(resource.owner_user_id) !== expectedCatalogOwner) return null;
        if (provenance?.source === "ADMIN") {
          if (!Number.isSafeInteger(expectedCatalogOwner) || expectedCatalogOwner < 1 || expectedCatalogOwner === owner ||
              !resourceSharingPolicy || typeof resourceSharingPolicy.resolveForTask !== "function") return null;
          const shared = await resourceSharingPolicy.resolveForTask({
            resourceId: Number(assignment.resource_id), resourceType: String(assignment.resource_type).toUpperCase(),
            taskOwnerUserId: owner,
          });
          const sharedResource = plain(shared?.resource);
          if (shared?.source !== "ADMIN" || !sharedResource ||
              Number(sharedResource.id) !== Number(assignment.resource_id) ||
              Number(sharedResource.owner_user_id) !== expectedCatalogOwner ||
              sharedResource.status !== "ACTIVE" || sharedResource.archived_at != null) return null;
          // The sharing policy is authoritative for the live Admin-owned resource;
          // do not trust a stale or inconsistent catalog lookup for enabled/config state.
          resource = sharedResource;
        }
        const config = {
          ...(resource?.configuration_json && typeof resource.configuration_json === "object" ? resource.configuration_json : {}),
          ...(assignment.configuration_json && typeof assignment.configuration_json === "object" ? assignment.configuration_json : {}),
        };
        const rawCapabilities = resource?.capabilities_json;
        const capabilities = Array.isArray(rawCapabilities)
          ? rawCapabilities.map(item => typeof item === "string" ? item : item?.capability).filter(item => typeof item === "string" && item.trim())
          : [];
        const rawType = String(assignment.resource_type || "").toUpperCase();
        const type = rawType === "TOOL" ? "TOOL"
          : rawType === "AI_FUNCTIONALITY" ? "UTILITY"
            : rawType === "KNOWLEDGE_SOURCE" ? "KNOWLEDGE"
              : "OTHER";
        return Object.freeze({
          id: String(assignment.id),
          name: String(assignment.display_name || resource?.display_name || assignment.resource_key),
          source: assignment.configuration_json?.aetherResourceProvenance?.source === "ADMIN" ? "admin" : "task",
          provenance: assignment.configuration_json?.aetherResourceProvenance?.source === "ADMIN" ? "ADMIN" : "USER",
          type,
          capabilities: Object.freeze(capabilities),
          enabled: assignment.status === "ACTIVE" &&
            (resource
              ? resource.status === "ACTIVE" && resource.configuration_json?.enabled !== false
              : rawType === "AI_MODEL") &&
            assignment.configuration_json?.enabled !== false,
          status: assignment.status === "ACTIVE" ? "available" : "disabled",
          assignmentId: assignment.id,
          resourceId: assignment.resource_id ?? null,
          resourceType: rawType,
        });
      })).then(items => items.filter(Boolean));
    },

    async getPrimaryAIModel({ ownerUserId, taskId } = {}) {
      const owner = positiveId(ownerUserId, "user id");
      const task = await ownedTask(taskId, owner);
      try {
        const row = await TaskResourceAssignment.findOne({ where: {
          owner_user_id: owner, task_id: task.id, resource_type: "AI_MODEL",
          status: "ACTIVE", archived_at: null, is_primary: true,
        }, order: [["updated_at", "DESC"]] });
        return row ? plain(row) : null;
      } catch (error) {
        if (isMissingResourceTable(error)) return null;
        throw error;
      }
    },
  });
}
