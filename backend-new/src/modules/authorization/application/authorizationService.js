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
function positiveId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) fail(`Invalid ${label} ID.`, "VALIDATION_ERROR", 400);
  return id;
}
function cleanDescription(value) {
  if (typeof value !== "string" && value !== null) fail("Description must be a string.", "VALIDATION_ERROR", 400);
  const description = value?.trim() || null;
  if (description && description.length > 500) fail("Description cannot exceed 500 characters.", "VALIDATION_ERROR", 400);
  return description;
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
      const id = positiveId(roleId, "role");
      const role = await permissionRepository.findRoleById(id);
      if (!role) fail("Role not found.", "NOT_FOUND", 404);
      return role;
    },
    async createRole(input = {}) {
      const name = normalizeRoleName(input.name);
      if (["MASTER_ADMIN", "USER"].includes(name)) fail("System role names are reserved.", "VALIDATION_ERROR", 400);
      if (typeof input.description !== "undefined" && input.description !== null && typeof input.description !== "string") fail("Description must be a string.", "VALIDATION_ERROR", 400);
      const description = cleanDescription(input.description ?? null);
      try { return await permissionRepository.createRole({ name, description }); }
      catch (error) {
        if (error?.name === "SequelizeUniqueConstraintError" || error?.original?.code === "23505") fail("A role with this name already exists.", "ROLE_ALREADY_EXISTS", 409);
        throw error;
      }
    },
    async updateRole(roleId, input = {}) {
      const id = positiveId(roleId, "role");
      const role = await permissionRepository.findRoleById(id);
      if (!role) fail("Role not found.", "NOT_FOUND", 404);
      if ([1, 2].includes(id) || ["MASTER_ADMIN", "USER"].includes(role.name)) fail("System roles cannot be modified.", "PROTECTED_ROLE", 403);
      if (typeof input.name !== "undefined") fail("Role names are immutable after creation.", "VALIDATION_ERROR", 400);
      const description = cleanDescription(input.description);
      await permissionRepository.updateRoleDescription(id, description);
      return permissionRepository.findRoleById(id);
    },
    async deleteRole(roleId) {
      const id = positiveId(roleId, "role");
      const role = await permissionRepository.findRoleById(id);
      if (!role) fail("Role not found.", "NOT_FOUND", 404);
      if ([1, 2].includes(id) || ["MASTER_ADMIN", "USER"].includes(role.name)) fail("System roles cannot be deleted.", "PROTECTED_ROLE", 403);
      const assignedUsers = await permissionRepository.countUsersForRole(id);
      if (assignedUsers > 0) fail("Role is assigned to users and cannot be deleted.", "ROLE_IN_USE", 409);
      const deleted = await permissionRepository.deleteRole(id);
      if (!deleted) fail("Role is assigned to users or could not be deleted.", "ROLE_IN_USE", 409);
      return { id, deleted: true };
    },
    async createPermission(input = {}) {
      if (typeof input.name !== "string") fail("Permission name is required.", "VALIDATION_ERROR", 400);
      const name = input.name.trim().toLowerCase();
      if (!/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(name) || name.length > 100) fail("Permission name must be a valid key such as users.read.", "VALIDATION_ERROR", 400);
      if (typeof input.description !== "undefined" && input.description !== null && typeof input.description !== "string") fail("Description must be a string.", "VALIDATION_ERROR", 400);
      const description = cleanDescription(input.description ?? null);
      try { return await permissionRepository.createPermission({ name, description }); }
      catch (error) { if (error?.name === "SequelizeUniqueConstraintError" || error?.original?.code === "23505") fail("A permission with this name already exists.", "PERMISSION_ALREADY_EXISTS", 409); throw error; }
    },
    async updatePermission(permissionId, input = {}) {
      const id = positiveId(permissionId, "permission");
      const permission = await permissionRepository.findPermissionById(id);
      if (!permission) fail("Permission not found.", "NOT_FOUND", 404);
      if (typeof input.name !== "undefined") fail("Permission keys are immutable after creation.", "VALIDATION_ERROR", 400);
      const description = cleanDescription(input.description);
      await permissionRepository.updatePermissionDescription(id, description);
      return permissionRepository.findPermissionById(id);
    },
    async deletePermission(permissionId) {
      const id = positiveId(permissionId, "permission");
      const permission = await permissionRepository.findPermissionById(id);
      if (!permission) fail("Permission not found.", "NOT_FOUND", 404);
      await permissionRepository.deletePermission(id);
      return { id, deleted: true };
    },
    async getPermissionMatrix() {
      const [roles, permissions] = await Promise.all([permissionRepository.listRoles(), permissionRepository.listPermissions()]);
      const assignments = await Promise.all(roles.map(async role => {
        const result = await permissionRepository.listRolePermissions(role.id);
        return { roleId: role.id, permissionIds: (result?.permissions || []).map(permission => permission.id) };
      }));
      return { roles, permissions, assignments };
    },
    async listPermissions() { return permissionRepository.listPermissions(); },
    async listRolePermissions(actor, roleId) {
      if (!master(actor)) fail("Master Admin privileges are required.", "FORBIDDEN", 403);
      const id = positiveId(roleId, "role");
      const result = await permissionRepository.listRolePermissions(id);
      if (!result) fail("Role not found.", "NOT_FOUND", 404);
      return result;
    },
    async assignRolePermissions(roleId, permissionIds) {
      const id = positiveId(roleId, "role");
      const role = await permissionRepository.findRoleById(id);
      if (!role) fail("Role not found.", "NOT_FOUND", 404);
      if (id === 1 || role.name === "MASTER_ADMIN") fail("Master Admin permissions are always unrestricted and cannot be changed.", "PROTECTED_ROLE", 403);
      const ids = normalizePermissionIds(permissionIds);
      const found = ids.length ? await permissionRepository.findPermissionIds(ids) : [];
      if (found.length !== ids.length) fail("One or more permission IDs do not exist.", "VALIDATION_ERROR", 400);
      return permissionRepository.assignRolePermissions(id, ids);
    },
    async assignUserRole(userId, roleId) {
      const targetUserId = positiveId(userId, "user");
      const targetRoleId = positiveId(roleId, "role");
      const role = await permissionRepository.findRoleById(targetRoleId);
      if (!role) fail("Role not found.", "NOT_FOUND", 404);
      if (targetRoleId === 1 || role.name === "MASTER_ADMIN") fail("Master Admin role cannot be assigned through this endpoint.", "PROTECTED_ROLE", 403);
      const user = await permissionRepository.findUserById(targetUserId);
      if (!user) fail("User not found.", "NOT_FOUND", 404);
      if (targetUserId === 1 || Number(user.role_id) === 1 || user.is_master_admin === true || user.is_master_admin === 1) fail("The Master Admin account cannot be reassigned.", "PROTECTED_USER", 403);
      const updated = await permissionRepository.updateUserRole(targetUserId, targetRoleId);
      if (!updated) fail("User role could not be updated because the account changed or is protected.", "USER_ROLE_ASSIGNMENT_CONFLICT", 409);
      return { userId: targetUserId, roleId: targetRoleId, roleName: role.name };
    },
    async getPermissionNames(user) {
      if (!user || !Number.isSafeInteger(Number(user.roleId))) return [];
      if (master(user)) return (await permissionRepository.listPermissions()).map(item => item.name);
      return permissionRepository.listPermissionNamesForRole(user.roleId);
    },
  });
}
