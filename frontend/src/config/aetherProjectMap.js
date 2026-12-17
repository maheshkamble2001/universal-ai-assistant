/**
 * Aether project architecture map.
 * Code-managed architecture metadata only; never operational records.
 */
import { aetherWorkflowRegistry } from "./aetherWorkflowRegistry.js";

const slug = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const entities = new Map();
const relationships = [];
const addEntity = (entity) => { if (!entities.has(entity.id)) entities.set(entity.id, Object.freeze(entity)); };
const addRelationship = (from, to, type, sourceWorkflowId) => {
  const id = `${from}:${type}:${to}`;
  if (!relationships.some((item) => item.id === id)) relationships.push(Object.freeze({ id, from, to, type, sourceWorkflowId }));
};

addEntity({ id: "project:aether", type: "project", name: "Aether", area: "Project", status: "ACTIVE", summary: "Human knowledge, skills, capabilities and development." });
for (const flow of aetherWorkflowRegistry) {
  const workflowId = `workflow:${flow.id}`;
  addEntity({ id: workflowId, type: "workflow", name: flow.name, area: flow.area, status: flow.status, summary: flow.summary, entrypoints: flow.entrypoints, impacts: flow.impacts, sourceId: flow.id });
  addRelationship("project:aether", workflowId, "contains", flow.id);
  for (const component of flow.components || []) {
    const id = `component:${slug(component)}`;
    addEntity({ id, type: "component", name: component, area: flow.area, status: "REGISTERED", summary: "Architecture component referenced by the project workflow inventory." });
    addRelationship(id, workflowId, "implements", flow.id);
    addRelationship(workflowId, id, "uses", flow.id);
  }
  for (const dependency of flow.dependencies || []) {
    const id = `dependency:${slug(dependency)}`;
    addEntity({ id, type: "dependency", name: dependency, area: flow.area, status: "REGISTERED", summary: "Architecture dependency referenced by the project workflow inventory." });
    addRelationship(workflowId, id, "depends_on", flow.id);
  }
  for (const path of flow.entrypoints || []) {
    const api = path.startsWith("/api/");
    const id = `${api ? "api" : "page"}:${slug(path)}`;
    addEntity({ id, type: api ? "api" : "page", name: path, area: flow.area, status: "REGISTERED", summary: api ? "Registered API entrypoint." : "Registered application page or route entrypoint.", path });
    addRelationship(workflowId, id, api ? "calls" : "exposes", flow.id);
  }
}
export const aetherProjectEntities = Object.freeze([...entities.values()]);
export const aetherProjectRelationships = Object.freeze(relationships);
export const aetherProjectEntityTypes = Object.freeze(["project", "workflow", "component", "dependency", "page", "api"]);
export const AETHER_PROJECT_MAP_VERSION = "0.2.0";
export const AETHER_PROJECT_MAP_SOURCE = "Code-managed static architecture registry";
