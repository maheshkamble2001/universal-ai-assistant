import { createCollectionSlugBase, normalizeCollectionName } from "./taskCollectionPolicy.js";

export function validateTaskTaxonomyItem(input = {}) {
  const name = normalizeCollectionName(input.name);
  if (!name) return { valid: false, code: "TAXONOMY_NAME_REQUIRED", message: "Name is required." };
  if (name.length < 2 || name.length > 100) return { valid: false, code: "TAXONOMY_NAME_INVALID", message: "Name must be between 2 and 100 characters." };
  const key = createCollectionSlugBase(name);
  if (!key) return { valid: false, code: "TAXONOMY_NAME_INVALID", message: "Name must contain letters or numbers supported by the collection slug format." };
  const description = typeof input.description === "string" ? input.description.trim().slice(0, 1000) : "";
  return { valid: true, value: { name, key, description } };
}
