import { CLASSIFICATION_TYPES } from "../../../database/models/registerClassificationModels.js";

const SOURCES = new Set(["MANUAL", "AI", "IMPORT", "INTEGRATION"]);
const STATUSES = new Set(["ACTIVE", "ARCHIVED"]);
const VISIBILITY = new Set(["PERSONAL", "WORKSPACE", "SYSTEM"]);

export function normalizeClassificationName(value) {
  return typeof value === "string" ? value.trim().replace(/\\s+/g, " ") : "";
}

export function createClassificationSlug(value) {
  return normalizeClassificationName(value).toLowerCase().normalize("NFKD")
    .replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function validateClassificationInput(input = {}, { partial = false } = {}) {
  const value = {};
  if (!partial || input.name !== undefined) {
    const name = normalizeClassificationName(input.name);
    if (name.length < 2 || name.length > 150 || !createClassificationSlug(name)) {
      return { valid: false, code: "CLASSIFICATION_NAME_INVALID", message: "Name must contain 2 to 150 letters or numbers." };
    }
    value.name = name;
    value.slug = createClassificationSlug(name);
  }
  if (!partial || input.description !== undefined) {
    if (input.description !== undefined && typeof input.description !== "string") {
      return { valid: false, code: "CLASSIFICATION_DESCRIPTION_INVALID", message: "Description must be text." };
    }
    value.description = typeof input.description === "string" ? input.description.trim().slice(0, 4000) : "";
  }
  for (const key of ["code", "parentId"]) {
    if (input[key] !== undefined) {
      if (key === "code" && input[key] !== null && typeof input[key] !== "string") {
        return { valid: false, code: "CLASSIFICATION_CODE_INVALID", message: "Code must be text." };
      }
      if (key === "parentId" && input[key] !== null && (!/^\\d+$/.test(String(input[key])) || Number(input[key]) < 1)) {
        return { valid: false, code: "CLASSIFICATION_PARENT_INVALID", message: "Parent classification is invalid." };
      }
      value[key === "parentId" ? "parent_id" : key] = key === "code" ? (input[key]?.trim() || null) : (input[key] === null ? null : Number(input[key]));
    }
  }
  if (input.status !== undefined) {
    if (!STATUSES.has(input.status)) return { valid: false, code: "CLASSIFICATION_STATUS_INVALID", message: "Status must be ACTIVE or ARCHIVED." };
    value.status = input.status;
  }
  if (input.visibilityScope !== undefined && !VISIBILITY.has(input.visibilityScope)) {
    return { valid: false, code: "CLASSIFICATION_VISIBILITY_INVALID", message: "Visibility scope is invalid." };
  }
  return { valid: true, value };
}

export function resolveClassificationType(type) {
  return CLASSIFICATION_TYPES.find((item) => item.key === String(type || "").toLowerCase()) || null;
}

export function createClassificationError(message, code, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}
