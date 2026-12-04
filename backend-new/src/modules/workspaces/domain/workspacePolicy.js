export function normalizeWorkspaceName(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}
export function createWorkspaceSlugBase(name) {
  return name.toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
export function validateWorkspaceName(value) {
  const name = normalizeWorkspaceName(value);
  if (!name) return { valid: false, message: "Workspace name is required." };
  if (name.length < 3 || name.length > 100) return { valid: false, message: "Workspace name must be between 3 and 100 characters." };
  if (!createWorkspaceSlugBase(name)) return { valid: false, message: "Workspace name must contain letters or numbers." };
  return { valid: true, name };
}
