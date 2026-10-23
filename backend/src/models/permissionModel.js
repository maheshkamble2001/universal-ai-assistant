import db from "../config/database.js";

export function hasPermission(roleId, permissionName) {
  const result = db.prepare(`
    SELECT r.name AS role_name, p.name AS permission_name
    FROM role_permissions rp
    INNER JOIN roles r ON r.id = rp.role_id
    INNER JOIN permissions p ON p.id = rp.permission_id
    WHERE rp.role_id = ?
      AND p.name = ?
    LIMIT 1
  `).get(roleId, permissionName);

  return result || null;
}