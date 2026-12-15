import { CLASSIFICATION_TYPES } from "../../../database/models/registerClassificationModels.js";

const STATUSES = new Set(["ACTIVE", "ARCHIVED"]);
const VISIBILITY = new Set(["PERSONAL", "WORKSPACE", "SYSTEM"]);

export function normalizeClassificationName(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function createClassificationSlug(value) {
  return normalizeClassificationName(value).toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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
  const parentInput = input.parentId !== undefined ? input.parentId : input.parent_id;
  if (input.code !== undefined) {
    if (input.code !== null && typeof input.code !== "string") {
      return { valid: false, code: "CLASSIFICATION_CODE_INVALID", message: "Code must be text." };
    }
    const code = typeof input.code === "string" ? input.code.trim() : "";
    if (code.length > 80) return { valid: false, code: "CLASSIFICATION_CODE_INVALID", message: "Code must be 80 characters or fewer." };
    value.code = code || null;
  }
  if (input.parentId !== undefined || input.parent_id !== undefined) {
    if (parentInput !== null && (!/^\d+$/.test(String(parentInput)) || Number(parentInput) < 1 || !Number.isSafeInteger(Number(parentInput)))) {
      return { valid: false, code: "CLASSIFICATION_PARENT_INVALID", message: "Parent classification is invalid." };
    }
    value.parent_id = parentInput === null ? null : Number(parentInput);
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
