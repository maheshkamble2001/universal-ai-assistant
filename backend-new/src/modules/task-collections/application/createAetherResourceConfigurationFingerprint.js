import { createHash } from "node:crypto";

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!value || typeof value !== "object") return value;
  return Object.keys(value).sort().reduce((result, key) => {
    if (value[key] !== undefined) result[key] = canonicalize(value[key]);
    return result;
  }, {});
}

export function createAetherResourceConfigurationFingerprint(resource) {
  if (!resource || typeof resource !== "object" || Array.isArray(resource)) {
    throw new TypeError("A task resource assignment is required.");
  }
  const snapshot = {
    id: Number(resource.id),
    resourceId: resource.resource_id ?? resource.resourceId ?? null,
    resourceType: String(resource.resource_type || resource.resourceType || "").toUpperCase(),
    resourceKey: String(resource.resource_key || resource.resourceKey || "").toLowerCase(),
    configuration: resource.configuration_json ?? resource.configurationJson ?? {},
  };
  return createHash("sha256").update(JSON.stringify(canonicalize(snapshot))).digest("hex");
}
