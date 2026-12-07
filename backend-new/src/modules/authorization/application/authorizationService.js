import { hasRole } from "../domain/rolePolicy.js";
function fail(message, code, statusCode) { throw Object.assign(new Error(message), { code, statusCode }); }
function normalizeRoleName(value) {
  if (typeof value !== "string") fail("Role name is required.", "VALIDATION_ERROR", 400);
  const name = value.trim().toUpperCase().replace(/[\\s-]+/g, "_");
  if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(name)) fail("Role name must contain 2-50 letters, numbers or underscores.", "VALIDATION_ERROR", 400);
  return name;
}
function normalizePermissionIds(values) {
  if (!Array.isArray(values) || values.length > 500) fail("permissionIds must be an array of at most 500 IDs.", "VALIDATION_ERROR", 400);
  const ids = values.map(Number);
  if (ids.some(id => !Number.isSafeInteger(id) || id <= 0)) fail("Every permission ID must be a positive integer.", "VALIDATION_ERROR", 400);
  return [...new Set(ids)];
}
export function createAuthorizationService({ permissionRepository } = {}) {
  if (!permissionRepository || typeof permissionRepository.hasPermission !== "function") throw new TypeError("A permission repository is required.");
  const master = user => hasRole(user, "MASTER_ADMIN");
  return Object.freeze({
    hasRole(user, ...roles) { return hasRole(user, ...roles); },
    async hasPermission(user, permissionName) {
      if (!user || !Number.isSafeInteger(Number(user.roleId)) || typeof permissionName !== "string" || !permissionName.trim()) return false;
      if (master(user)) return true;
      return Boolean(await permissionRepository.hasPermission(user.roleId, permissionName.trim()));
    },
    async listRoles() { return permissionRepository.listRoles(); },
    async getRoleById(roleId) {
      const id = Number(roleId);
      if (!Number.isSafeInteger(id) || id <= 0) fail("Invalid role ID.", "VALIDATION_ERROR", 400);
      const role = await permissionRepository.findRoleById(id);
      if (!role) fail("Role not found.", "NOT_FOUND", 404);
      return role;
    },
    async createRole(input = {}) {
      const name = normalizeRoleName(input.name);
      if (["MASTER_ADMIN", "USER"].includes(name)) fail("System role names are reserved.", "VALIDATION_ERROR", 400);
      if (typeof input.description !== "undefined" && input.description !== null && typeof input.description !== "string") fail("Description must be a string.", "VALIDATION_ERROR", 400);
      const description = input.description?.trim() || null;
      if (description && description.length > 500) fail("Description cannot exceed 500 characters.", "VALIDATION_ERROR", 400);
      try { return await permissionRepository.createRole({ name, description }); }
      catch (error) {
        if (error?.name === "SequelizeUniqueConstraintError" || error?.original?.code === "23505") fail("A role with this name already exists.", "ROLE_ALREADY_EXISTS", 409);
        throw error;
      }
    },
    async updateRole(roleId, input = {}) {
      const id = Number(roleId);
      if (!Number.isSafeInteger(id) || id <= 0) fail("Invalid role ID.", "VALIDATION_ERROR", 400);
      const role = await permissionRepository.findRoleById(id);
      if (!role) fail("Role not found.", "NOT_FOUND", 404);
      if (["MASTER_ADMIN", "USER"].includes(role.name)) fail("System roles cannot be modified.", "PROTECTED_ROLE", 403);
      if (typeof input.name !== "undefined") fail("Role names are immutable after creation.", "VALIDATION_ERROR", 400);
      if (typeof input.description !== "string" && input.description !== null) fail("Description must be a string.", "VALIDATION_ERROR", 400);
      const description = input.description?.trim() || null;
      if (description && description.length > 500) fail("Description cannot exceed 500 characters.", "VALIDATION_ERROR", 400);
      await permissionRepository.updateRoleDescription(id, description);
      return permissionRepository.findRoleById(id);
    },
    async createPermission(input = {}) {
      if (typeof input.name !== "string") fail("Permission name is required.", "VALIDATION_ERROR", 400);
      const name = input.name.trim().toLowerCase();
      if (!/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(name) || name.length > 100) fail("Permission name must be a valid key such as users.read.", "VALIDATION_ERROR", 400);
      if (typeof input.description !== "undefined" && input.description !== null && typeof input.description !== "string") fail("Description must be a string.", "VALIDATION_ERROR", 400);
      const description = input.description?.trim() || null;
      if (description && description.length > 500) fail("Description cannot exceed 500 characters.", "VALIDATION_ERROR", 400);
      try { return await permissionRepository.createPermission({ name, description }); }
      catch (error) { if (error?.name === "SequelizeUniqueConstraintError" || error?.original?.code === "23505") fail("A permission with this name already exists.", "PERMISSION_ALREADY_EXISTS", 409); throw error; }
    },
    async listPermissions() { return permissionRepository.listPermissions(); },
    async listRolePermissions(actor, roleId) {
      if (!master(actor)) fail("Master Admin privileges are required.", "FORBIDDEN", 403);
      const id = Number(roleId);
      if (!Number.isSafeInteger(id) || id <= 0) fail("Invalid role ID.", "VALIDATION_ERROR", 400);
      const result = await permissionRepository.listRolePermissions(id);
      if (!result) fail("Role not found.", "NOT_FOUND", 404);
      return result;
    },
    async assignRolePermissions(roleId, permissionIds) {
      const id = Number(roleId);
      if (!Number.isSafeInteger(id) || id <= 0) fail("Invalid role ID.", "VALIDATION_ERROR", 400);
      const role = await permissionRepository.findRoleById(id);
      if (!role) fail("Role not found.", "NOT_FOUND", 404);
      if (role.name === "MASTER_ADMIN") fail("Master Admin permissions are always unrestricted and cannot be changed.", "PROTECTED_ROLE", 403);
      const ids = normalizePermissionIds(permissionIds);
      const found = ids.length ? await permissionRepository.findPermissionIds(ids) : [];
      if (found.length !== ids.length) fail("One or more permission IDs do not exist.", "VALIDATION_ERROR", 400);
      return permissionRepository.assignRolePermissions(id, ids);
    },
    async getPermissionNames(user) {
      if (!user || !Number.isSafeInteger(Number(user.roleId))) return [];
      if (master(user)) return (await permissionRepository.listPermissions()).map(item => item.name);
      return permissionRepository.listPermissionNamesForRole(user.roleId);
    },
  });
}
