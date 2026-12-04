import { validateWorkspaceName } from "../domain/workspacePolicy.js";
function problem(message, code, statusCode) { throw Object.assign(new Error(message), { code, statusCode }); }
export function createWorkspaceService({ repository } = {}) {
  if (!repository || typeof repository.list !== "function" || typeof repository.create !== "function") throw new TypeError("A workspace repository is required.");
  return Object.freeze({
    async list(options = {}) {
      const limit = Math.min(100, Math.max(1, Number.parseInt(options.limit, 10) || 10));
      const offset = Math.max(0, Number.parseInt(options.offset, 10) || 0);
      const search = typeof options.search === "string" ? options.search.trim().slice(0, 100) : "";
      return repository.list({ limit, offset, search });
    },
    async create({ name, ownerUserId } = {}) {
      const validation = validateWorkspaceName(name);
      if (!validation.valid) problem(validation.message, "VALIDATION_ERROR", 400);
      const ownerId = Number(ownerUserId);
      if (!Number.isSafeInteger(ownerId) || ownerId < 1) problem("A valid workspace owner is required.", "VALIDATION_ERROR", 400);
      try { return await repository.create({ name: validation.name, ownerUserId: ownerId }); }
      catch (error) {
        if (error?.name === "SequelizeUniqueConstraintError" || error?.code === "23505") problem("A workspace with conflicting data already exists.", "CONFLICT", 409);
        throw error;
      }
    },
  });
}
