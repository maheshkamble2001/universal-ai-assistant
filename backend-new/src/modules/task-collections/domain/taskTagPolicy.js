import { createCollectionSlugBase, normalizeCollectionName } from "./taskCollectionPolicy.js";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function validateTaskTag(input = {}) {
  const name = normalizeCollectionName(input.name);
  if (!name) return { valid: false, code: "TASK_TAG_NAME_REQUIRED", message: "Tag name is required." };
  if (name.length < 2 || name.length > 40) {
    return { valid: false, code: "TASK_TAG_NAME_INVALID", message: "Tag name must be between 2 and 40 characters." };
  }

  const key = createCollectionSlugBase(name);
  if (!key) return { valid: false, code: "TASK_TAG_NAME_INVALID", message: "Tag name must contain supported letters or numbers." };

  const color = input.color === undefined || input.color === null || input.color === "" ? null : String(input.color).trim();
  if (color !== null && !HEX_COLOR.test(color)) {
    return { valid: false, code: "TASK_TAG_COLOR_INVALID", message: "Tag color must be a six-digit hexadecimal color." };
  }

  const description = typeof input.description === "string" ? input.description.trim().slice(0, 250) : "";
  return { valid: true, value: { name, key, color: color?.toLowerCase() ?? null, description } };
}
