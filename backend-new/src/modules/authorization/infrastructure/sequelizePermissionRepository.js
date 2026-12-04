export function createSequelizePermissionRepository({ Role, Permission, RolePermission } = {}) {
  for (const [name, model] of Object.entries({ Role, Permission, RolePermission })) {
    if (!model) throw new TypeError(`Registered Sequelize ${name} model is required.`);
  }
  return Object.freeze({
    async hasPermission(roleId, permissionName) {
      const role = await Role.findOne({
        attributes: ["id", "name"],
        where: { id: Number(roleId) },
        include: [{ model: Permission, as: "permissions", attributes: ["name"], through: { attributes: [] }, where: { name: String(permissionName).trim() }, required: true }],
      });
      if (!role || !role.permissions?.length) return null;
      return { role_name: role.name, permission_name: role.permissions[0].name };
    },
    async listRoles() {
      return Role.findAll({ attributes: ["id", "name", "description", "created_at"], order: [["id", "ASC"]], raw: true });
    },
    async findRoleById(id) {
      return Role.findByPk(Number(id), { attributes: ["id", "name", "description", "created_at"], raw: true });
    },
    async createRole({ name, description }) {
      const role = await Role.create({ name, description: description || null, created_at: new Date().toISOString() });
      return role.get ? role.get({ plain: true }) : role;
    },
    async updateRoleDescription(id, description) {
      const [count] = await Role.update({ description: description || null }, { where: { id: Number(id) } });
      return count > 0;
    },
    async createPermission({ name, description }) {\n      const permission = await Permission.create({ name, description: description || null, created_at: new Date().toISOString() });\n      return permission.get ? permission.get({ plain: true }) : permission;\n    },\n    async listPermissions() {
      return Permission.findAll({ attributes: ["id", "name", "description", "created_at"], order: [["name", "ASC"]], raw: true });
    },
    async listRolePermissions(roleId) {
      const role = await Role.findByPk(Number(roleId), {
        attributes: ["id", "name"],
        include: [{ model: Permission, as: "permissions", attributes: ["id", "name", "description"], through: { attributes: [] } }],
      });
      return role ? { roleId: role.id, roleName: role.name, permissions: (role.permissions || []).map(item => item.get ? item.get({ plain: true }) : item) } : null;
    },
    async listPermissionNamesForRole(roleId) {
      const result = await this.listRolePermissions(roleId);
      return result?.permissions.map(item => item.name) || [];
    },
    async assignRolePermissions(roleId, permissionIds) {
      const transaction = await Role.sequelize.transaction();
      try {
        await RolePermission.destroy({ where: { role_id: Number(roleId) }, transaction });
        if (permissionIds.length) {
          await RolePermission.bulkCreate(permissionIds.map(permission_id => ({
            role_id: Number(roleId), permission_id, created_at: new Date().toISOString(),
          })), { transaction });
        }
        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
      return this.listRolePermissions(roleId);
    },
    async findPermissionIds(ids) {
      return Permission.findAll({ where: { id: ids }, attributes: ["id"], raw: true });
    },
  });
}
