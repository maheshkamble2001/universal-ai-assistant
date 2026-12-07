import { getMenuCatalog } from "../domain/menuCatalog.js";
import { requireMasterAdmin } from "../domain/rolePolicy.js";
function fail(message, code, statusCode) { throw Object.assign(new Error(message), { code, statusCode }); }
function respondError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({ success: false, message: status < 500 ? error.message : "Internal server error." });
}
export function createAuthorizationController({ authorizationService } = {}) {
  if (!authorizationService) throw new TypeError("An authorization service is required.");
  const assertAdmin = req => { if (!requireMasterAdmin(req.auth)) fail("Master Admin privileges are required.", "FORBIDDEN", 403); };
  return Object.freeze({
    async listRoles(req, res) { try { assertAdmin(req); return res.json({ success: true, data: await authorizationService.listRoles() }); } catch (e) { return respondError(res, e); } },
    async getRole(req, res) { try { assertAdmin(req); const role = await authorizationService.getRoleById(req.params.roleId); return res.json({ success: true, data: role }); } catch (e) { return respondError(res, e); } },
    async createRole(req, res) { try { assertAdmin(req); const role = await authorizationService.createRole(req.body || {}); return res.status(201).json({ success: true, data: role }); } catch (e) { return respondError(res, e); } },
    async updateRole(req, res) { try { assertAdmin(req); const role = await authorizationService.updateRole(req.params.roleId, req.body || {}); return res.json({ success: true, data: role }); } catch (e) { return respondError(res, e); } },
    async deleteRole(req, res) { try { assertAdmin(req); const data = await authorizationService.deleteRole(req.params.roleId); return res.json({ success: true, data }); } catch (e) { return respondError(res, e); } },
    async createPermission(req, res) { try { assertAdmin(req); const permission = await authorizationService.createPermission(req.body || {}); return res.status(201).json({ success: true, data: permission }); } catch (e) { return respondError(res, e); } },
    async listPermissions(req, res) { try { assertAdmin(req); return res.json({ success: true, data: await authorizationService.listPermissions() }); } catch (e) { return respondError(res, e); } },
    async updatePermission(req, res) { try { assertAdmin(req); const data = await authorizationService.updatePermission(req.params.permissionId, req.body || {}); return res.json({ success: true, data }); } catch (e) { return respondError(res, e); } },
    async deletePermission(req, res) { try { assertAdmin(req); const data = await authorizationService.deletePermission(req.params.permissionId); return res.json({ success: true, data }); } catch (e) { return respondError(res, e); } },
    async permissionMatrix(req, res) { try { assertAdmin(req); return res.json({ success: true, data: await authorizationService.getPermissionMatrix() }); } catch (e) { return respondError(res, e); } },
    async assignUserRole(req, res) { try { assertAdmin(req); const data = await authorizationService.assignUserRole(req.params.userId, req.body?.roleId); return res.json({ success: true, data }); } catch (e) { return respondError(res, e); } },
    async listRolePermissions(req, res) { try { assertAdmin(req); const data = await authorizationService.listRolePermissions(req.auth, req.params.roleId); return res.json({ success: true, data }); } catch (e) { return respondError(res, e); } },
    async assignRolePermissions(req, res) { try { assertAdmin(req); const data = await authorizationService.assignRolePermissions(req.params.roleId, req.body?.permissionIds); return res.json({ success: true, data }); } catch (e) { return respondError(res, e); } },
    async menus(req, res) {
      try {
        const permissions = await authorizationService.getPermissionNames(req.auth);
        const data = requireMasterAdmin(req.auth) ? getMenuCatalog() : getMenuCatalog().filter(item => permissions.includes(item.permission));
        return res.json({ success: true, data });
      } catch (e) { return respondError(res, e); }
    },
  });
}
