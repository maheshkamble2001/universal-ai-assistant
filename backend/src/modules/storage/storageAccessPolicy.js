const ALLOWED_SCOPES = new Set(["shared", "model"]);
const ALLOWED_ACTIONS = new Set(["read", "write", "delete", "list"]);

function requirePositiveId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new TypeError(`${label} must be a positive integer.`);
  }
  return id;
}

/**
 * Evaluate a storage permission without trusting model-supplied paths or
 * provider identifiers. Grants are expected to come from the trusted
 * persistence layer, never directly from an API request or model output.
 *
 * Grant shape:
 * {
 *   userId: number,
 *   modelId: number | null, // null means any model for this user
 *   scope: "shared" | "model",
 *   permissions: ["read", "write", ...],
 *   isEnabled: true
 * }
 */
export function authorizeStorageAccess({ userId, modelId, scope, action, grants = [] }) {
  const safeUserId = requirePositiveId(userId, "userId");
  const safeModelId = requirePositiveId(modelId, "modelId");

  if (!ALLOWED_SCOPES.has(scope)) {
    throw new TypeError("Storage scope must be shared or model.");
  }
  if (!ALLOWED_ACTIONS.has(action)) {
    throw new TypeError("Storage action is not supported.");
  }
  if (!Array.isArray(grants)) {
    throw new TypeError("Storage grants must be an array.");
  }

  return grants.some((grant) => {
    if (!grant || grant.isEnabled !== true) return false;
    if (Number(grant.userId) !== safeUserId) return false;
    if (grant.scope !== scope) return false;
    if (scope === "model" && Number(grant.modelId) !== safeModelId) return false;
    if (scope === "shared" && grant.modelId != null && Number(grant.modelId) !== safeModelId) return false;
    return Array.isArray(grant.permissions) && grant.permissions.includes(action);
  });
}

export function assertStorageAccess(context) {
  if (!authorizeStorageAccess(context)) {
    const error = new Error("Storage access denied.");
    error.statusCode = 403;
    error.code = "STORAGE_ACCESS_DENIED";
    throw error;
  }
  return true;
}
