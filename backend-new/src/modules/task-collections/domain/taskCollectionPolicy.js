const COLLECTION_NAME_MIN = 2;
const COLLECTION_NAME_MAX = 120;
const COLLECTION_VISIBILITIES = new Set(["PRIVATE", "WORKSPACE", "SHARED", "PUBLIC"]);
const COLLECTION_SOURCES = new Set(["MANUAL", "AI", "IMPORT", "INTEGRATION"]);
const COLLECTION_STATUSES = new Set(["ACTIVE", "ARCHIVED"]);

export function normalizeCollectionName(value) {
  return typeof value === "string" ? value.trim().replace(/\\s+/g, " ") : "";
}

export function createCollectionSlugBase(value) {
  return normalizeCollectionName(value).toLowerCase().normalize("NFKD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function validateTaskCollection(input = {}) {
  const name = normalizeCollectionName(input.name);
  if (!name) return { valid: false, code: "COLLECTION_NAME_REQUIRED", message: "Collection name is required." };
  if (name.length < COLLECTION_NAME_MIN || name.length > COLLECTION_NAME_MAX) {
    return { valid: false, code: "COLLECTION_NAME_INVALID", message: `Collection name must be between ${COLLECTION_NAME_MIN} and ${COLLECTION_NAME_MAX} characters.` };
  }
  if (!createCollectionSlugBase(name)) {
    return { valid: false, code: "COLLECTION_NAME_INVALID", message: "Collection name must contain letters or numbers." };
  }
  const visibility = input.visibility ?? "PRIVATE";
  if (!COLLECTION_VISIBILITIES.has(visibility)) {
    return { valid: false, code: "COLLECTION_VISIBILITY_INVALID", message: "Collection visibility is invalid." };
  }
  const source = input.source ?? "MANUAL";
  if (!COLLECTION_SOURCES.has(source)) {
    return { valid: false, code: "COLLECTION_SOURCE_INVALID", message: "Collection source is invalid." };
  }
  const status = input.status ?? "ACTIVE";
  if (!COLLECTION_STATUSES.has(status)) {
    return { valid: false, code: "COLLECTION_STATUS_INVALID", message: "Collection status is invalid." };
  }
  const description = typeof input.description === "string" ? input.description.trim().slice(0, 2000) : "";
  return { valid: true, value: { name, description, visibility, source, status } };
}

export function canAccessTaskCollection({ collection, actorUserId, workspaceMember = false, explicitlyShared = false } = {}) {
  if (!collection || !Number.isSafeInteger(Number(actorUserId)) || Number(actorUserId) < 1) return false;
  if (Number(collection.owner_user_id) === Number(actorUserId)) return true;
  if (collection.visibility === "PRIVATE") return false;
  if (collection.visibility === "WORKSPACE") return workspaceMember;
  return collection.visibility === "SHARED" ? explicitlyShared : collection.visibility === "PUBLIC";
}
