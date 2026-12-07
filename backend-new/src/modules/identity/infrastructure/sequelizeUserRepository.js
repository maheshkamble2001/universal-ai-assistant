import { Op } from "sequelize";
import { normalizeEmail, USER_ROLES } from "../domain/userPolicy.js";

export function createSequelizeUserRepository({ User } = {}) {
  if (!User || typeof User.findOne !== "function" || typeof User.create !== "function" || typeof User.findByPk !== "function") {
    throw new TypeError("A registered Sequelize User model is required.");
  }
  return Object.freeze({
    async findByEmail(email, { includePassword = false } = {}) {
      const attributes = ["id", "full_name", "email", "role_id", "is_master_admin", "is_active", "created_at", "updated_at"];
      if (includePassword) attributes.push("password_hash");
      return User.findOne({ where: { email: normalizeEmail(email) }, attributes, raw: true });
    },
    async findById(id) {
      return User.findByPk(id, { attributes: ["id", "full_name", "email", "role_id", "is_master_admin", "is_active", "created_at", "updated_at"], raw: true });
    },
    async createPublicUser({ name, email, password_hash }) {
      const now = new Date().toISOString();
      return User.create({ full_name: name.trim(), email: normalizeEmail(email), password_hash, role_id: USER_ROLES.USER, is_master_admin: 0, is_active: 1, created_at: now, updated_at: now });
    },
    async updateProfile(id, { name }) {
      const [updated] = await User.update({ full_name: name, updated_at: new Date().toISOString() }, { where: { id, role_id: { [Op.ne]: USER_ROLES.MASTER_ADMIN }, is_master_admin: 0 } });
      return updated > 0;
    },
    async setActiveStatus(id, isActive) {
      const [updated] = await User.update({ is_active: isActive ? 1 : 0, updated_at: new Date().toISOString() }, { where: { id, role_id: { [Op.ne]: USER_ROLES.MASTER_ADMIN }, is_master_admin: 0 } });
      return updated > 0;
    },
    async list({ limit = 25, offset = 0, search = "", role = "all", status = "all" } = {}) {
      const where = {};
      const cleanSearch = typeof search === "string" ? search.trim().slice(0, 100) : "";
      if (cleanSearch) where[Op.or] = [
        { full_name: { [Op.iLike]: `%${cleanSearch}%` } },
        { email: { [Op.iLike]: `%${cleanSearch}%` } },
      ];
      if (role === "admin") where[Op.and] = [...(where[Op.and] || []), { [Op.or]: [{ is_master_admin: 1 }, { role_id: USER_ROLES.MASTER_ADMIN }] }];
      else if (role === "user") where[Op.and] = [...(where[Op.and] || []), { is_master_admin: 0, role_id: { [Op.ne]: USER_ROLES.MASTER_ADMIN } }];
      if (status === "active") where.is_active = 1;
      else if (status === "inactive") where.is_active = 0;
      return User.findAndCountAll({
        where,
        attributes: ["id", "full_name", "email", "role_id", "is_master_admin", "is_active", "created_at"],
        limit: Math.min(100, Math.max(1, Number(limit) || 25)),
        offset: Math.max(0, Number(offset) || 0),
        order: [["id", "DESC"]],
        raw: true,
      });
    },
  });
}
