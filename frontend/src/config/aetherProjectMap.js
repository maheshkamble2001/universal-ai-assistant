/**
 * Aether project architecture map.
 * Code-managed architecture metadata only; never operational records.
 * Nodes are derived from the static workflow inventory and describe architecture
 * boundaries, not live users, tasks, providers, resources or database rows.
 */
import { aetherWorkflowRegistry } from "./aetherWorkflowRegistry.js";
import { getAetherWorkflowOwner } from "./aetherExperienceOwnership.js";

const slug = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const titleCase = (value) => String(value).replace(/[-_]+/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
const entities = new Map();
const relationships = [];
const addEntity = (entity) => {
  if (!entities.has(entity.id)) entities.set(entity.id, Object.freeze(entity));
};
const addRelationship = (from, to, type, sourceWorkflowId) => {
  const id = `${from}:${type}:${to}`;
  if (!relationships.some((item) => item.id === id)) {
    relationships.push(Object.freeze({ id, from, to, type, sourceWorkflowId }));
  }
};

addEntity({
  id: "project:aether", type: "project", name: "Aether", area: "Project",
  status: "ACTIVE", summary: "Human knowledge, skills, capabilities and development.",
});

const moduleIds = new Map();
const systemIds = new Map();
const managementIds = new Map();

const getModule = (area) => {
  const key = area || "Unclassified";
  if (!moduleIds.has(key)) {
    const id = `module:${slug(key)}`;
    moduleIds.set(key, id);
    addEntity({
      id, type: "module", name: `${key} Module`, area: key,
      status: "REGISTERED",
      summary: `Architecture grouping for the ${key} workflows and implementation components.`,
    });
    addRelationship("project:aether", id, "contains");
  }
  return moduleIds.get(key);
};

const getSystem = (area) => {
  if (!["Core AI", "AI systems"].includes(area)) return null;
  if (!systemIds.has(area)) {
    const id = `ai_system:${slug(area)}`;
    systemIds.set(area, id);
    addEntity({
      id, type: "ai_system", name: area === "Core AI" ? "Core AI System" : "AI Systems",
      area, status: "REGISTERED",
      summary: area === "Core AI"
        ? "Core assistant runtime and shared AI capabilities."
        : "Provider, profile, operations and evaluation architecture.",
    });
    addRelationship("project:aether", id, "contains");
  }
  return systemIds.get(area);
};

const getManagement = (path, area) => {
  if (!path.startsWith("/admin/")) return null;
  const parts = path.split("/").filter(Boolean);
  const section = parts[1] || "admin";
  const key = section === "human-activity" && parts[2] === "task-ai"
    ? "human-activity-task-ai"
    : section;
  if (!managementIds.has(key)) {
    const id = `management:${slug(key)}`;
    managementIds.set(key, id);
    const name = key === "human-activity-task-ai"
      ? "Human Activity · Task AI Management"
      : `${titleCase(key)} Management`;
    addEntity({
      id, type: "management", name, area: area || "Administration",
      status: "REGISTERED",
      summary: "Static architecture grouping for related Admin routes and workflows; not a live management record.",
    });
    addRelationship("project:aether", id, "contains");
  }
  return managementIds.get(key);
};

const infrastructurePattern = /(supabase|database|redis|queue|worker|storage|filesystem|server|encryption|infrastructure|credential|runtime)/i;

// Static transcription of API router mounts in backend-new/src/app/routes.js.
// MOUNT entries represent router prefixes, not every nested HTTP endpoint.
const apiMountRegistry = [
  ["USE", "/admin/activity-management"], ["POST", "/crypto/session"],
  ["POST", "/crypto/decrypt"], ["GET", "/health"], ["POST", "/crypto/test"],
  ["USE", "/approvals"], ["USE", "/admin/notifications"], ["USE", "/migrations"],
  ["USE", "/database-migration"], ["USE", "/databases"], ["USE", "/admin/infrastructure"],
  ["USE", "/admin/prompt-ai"], ["USE", "/admin/ai-providers"],
  ["USE", "/admin/provider-management/models"], ["USE", "/admin/provider-management"],
  ["USE", "/provider-registry"], ["USE", "/admin/ai-providers/intelligence"],
  ["USE", "/ai"], ["USE", "/ai/profiles"], ["USE", "/ai/conversations"],
  ["USE", "/user-settings"], ["USE", "/admin/ai-utilities"], ["USE", "/ai/utilities"],
  ["USE", "/ai/google-models"], ["USE", "/ai/tts"], ["USE", "/task-collections"],
  ["USE", "/classifications"], ["USE", "/storage/providers"], ["USE", "/storage"],
  ["USE", "/storage/user"], ["USE", "/auth"], ["USE", "/authorization"],
  ["USE", "/admin"], ["USE", "/admin/workspaces"], ["POST", "/ai/chat"],
];
const apiModuleId = "module:api-surface";
addEntity({
  id: apiModuleId, type: "module", name: "Backend API Surface",
  area: "Backend API", status: "REGISTERED",
  summary: "Static inventory of API router mounts and directly registered routes from backend-new/src/app/routes.js.",
});
addRelationship("project:aether", apiModuleId, "contains");

for (const [method, routePath] of apiMountRegistry) {
  const fullPath = `/api${routePath === "/health" ? routePath : routePath}`;
  const id = `api:${slug(fullPath)}:${method.toLowerCase()}`;
  addEntity({
    id, type: "api", name: `${method} ${fullPath}`,
    area: "Backend API", status: "REGISTERED",
    summary: method === "USE"
      ? "Mounted API router prefix. Nested endpoints are defined by its router."
      : "Directly registered HTTP route in the application route registry.",
    path: fullPath, method, routeKind: method === "USE" ? "router_mount" : "direct_route",
  });
  addRelationship(apiModuleId, id, "contains");
}

for (const flow of aetherWorkflowRegistry) {
  const workflowId = `workflow:${flow.id}`;
  const moduleId = getModule(flow.area);
  addEntity({
    id: workflowId, type: "workflow", name: flow.name, area: flow.area,
    status: flow.status, summary: flow.summary, entrypoints: flow.entrypoints,
    owner: getAetherWorkflowOwner(flow.id), experience: getAetherWorkflowOwner(flow.id),
    impacts: flow.impacts, sourceId: flow.id,
  });
  addRelationship("project:aether", workflowId, "contains", flow.id);
  addRelationship(moduleId, workflowId, "contains", flow.id);

  const systemId = getSystem(flow.area);
  if (systemId) addRelationship(systemId, workflowId, "contains", flow.id);

  if (flow.area === "AI abilities") {
    const abilityId = `ability:${flow.id}`;
    addEntity({
      id: abilityId, type: "ability", name: flow.name, area: flow.area,
      status: flow.status, summary: flow.summary, sourceWorkflowId: flow.id,
    });
    addRelationship(workflowId, abilityId, "implements", flow.id);
    addRelationship("project:aether", abilityId, "contains", flow.id);
  }

  for (const component of flow.components || []) {
    const componentId = `component:${slug(component)}`;
    addEntity({
      id: componentId, type: "component", name: component, area: flow.area,
      status: "REGISTERED",
      summary: "Architecture component referenced by the project workflow inventory.",
    });
    addRelationship(componentId, workflowId, "implements", flow.id);
    addRelationship(workflowId, componentId, "uses", flow.id);

    if (/ability/i.test(component) && flow.area !== "AI abilities") {
      const abilityId = `ability:${slug(component)}`;
      addEntity({
        id: abilityId, type: "ability", name: component, area: flow.area,
        status: flow.status,
        summary: "Ability boundary referenced by the workflow component inventory.",
      });
      addRelationship(componentId, abilityId, "implements", flow.id);
      addRelationship(workflowId, abilityId, "uses", flow.id);
    }
  }

  for (const dependency of flow.dependencies || []) {
    const dependencyId = `dependency:${slug(dependency)}`;
    addEntity({
      id: dependencyId, type: "dependency", name: dependency, area: flow.area,
      status: "REGISTERED",
      summary: "Architecture dependency referenced by the project workflow inventory.",
    });
    addRelationship(workflowId, dependencyId, "depends_on", flow.id);

    if (infrastructurePattern.test(dependency)) {
      const infrastructureId = `infrastructure:${slug(dependency)}`;
      addEntity({
        id: infrastructureId, type: "infrastructure", name: dependency,
        area: "Platform infrastructure", status: "REGISTERED",
        summary: "Infrastructure or platform boundary referenced by architecture metadata; no live health data is queried.",
      });
      addRelationship(workflowId, infrastructureId, "uses", flow.id);
    }
  }

  for (const path of flow.entrypoints || []) {
    const isApi = path.startsWith("/api/");
    const isAdminPage = path.startsWith("/admin/");
    const entryId = `${isApi ? "api" : "page"}:${slug(path)}`;
    addEntity({
      id: entryId, type: isApi ? "api" : "page", name: path,
      area: flow.area, status: "REGISTERED",
      summary: isApi ? "Registered API entrypoint." : "Registered application page or route entrypoint.",
      path,
    });
    addRelationship(workflowId, entryId, isApi ? "calls" : "exposes", flow.id);
    if (isAdminPage) {
      const managementId = getManagement(path, flow.area);
      addRelationship(managementId, entryId, "contains", flow.id);
      addRelationship(workflowId, managementId, "uses", flow.id);
    }
  }
}

export const aetherProjectEntities = Object.freeze([...entities.values()]);
export const aetherProjectRelationships = Object.freeze(relationships);
export const aetherProjectEntityTypes = Object.freeze([
  "project", "management", "workflow", "ai_system", "ability",
  "module", "component", "dependency", "api", "infrastructure", "page",
]);
export const AETHER_PROJECT_MAP_VERSION = "0.4.0";
export const AETHER_PROJECT_MAP_SOURCE = "Code-managed static architecture registry";
