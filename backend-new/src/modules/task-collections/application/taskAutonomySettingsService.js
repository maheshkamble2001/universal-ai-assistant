const ACTION_KEYS = Object.freeze([
  "create", "update", "delete", "generateStructure",
  "createRequiresConfirmation", "updateRequiresConfirmation", "deleteRequiresConfirmation", "generateStructureRequiresConfirmation",
]);

function invalid(message) {
  throw Object.assign(new Error(message), { code: "AI_AUTONOMY_SETTINGS_INVALID", statusCode: 400 });
}

function normalizePatch(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) invalid("Settings must be an object.");
  if (Object.keys(input).some(key => !["enabled", "actions"].includes(key))) invalid("Only enabled and actions settings can be updated.");
  if (Object.prototype.hasOwnProperty.call(input, "enabled") && typeof input.enabled !== "boolean") invalid("enabled must be a boolean.");
  let actions;
  if (Object.prototype.hasOwnProperty.call(input, "actions")) {
    if (!input.actions || typeof input.actions !== "object" || Array.isArray(input.actions)) invalid("actions must be an object.");
    if (Object.keys(input.actions).some(key => !ACTION_KEYS.includes(key))) invalid("Unsupported AI task action setting.");
    if (Object.values(input.actions).some(value => typeof value !== "boolean")) invalid("Every action setting must be a boolean.");
    actions = input.actions;
  }
  return { enabled: input.enabled, actions };
}

export function createTaskAutonomySettingsService({ repository } = {}) {
  if (!repository || typeof repository.getForUser !== "function" || typeof repository.saveForUser !== "function") {
    throw new TypeError("A task AI autonomy settings repository is required.");
  }
  function userId(value) {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) invalid("A valid authenticated user is required.");
    return id;
  }
  return Object.freeze({
    async get(user) {
      const id = userId(user);
      return await repository.getForUser(id) || { enabled: false, actions: {} };
    },
    async update(user, input) {
      const id = userId(user);
      const patch = normalizePatch(input);
      const current = await repository.getForUser(id) || { enabled: false, actions: {} };
      return repository.saveForUser(id, {
        enabled: patch.enabled ?? current.enabled,
        actions: patch.actions ? { ...current.actions, ...patch.actions } : current.actions,
      });
    },
  });
}
