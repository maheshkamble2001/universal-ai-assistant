import { Op } from "sequelize";
import { normalizeEmail, USER_ROLES } from "../domain/userPolicy.js";

export function createSequelizeUserRepository({ User, databaseRuntime = null, sqliteConnection = null, primaryDatabase = "neon" } = {}) {
  if (!User || typeof User.findOne !== "function" || typeof User.create !== "function" || typeof User.findByPk !== "function") {
    throw new TypeError("A registered Sequelize User model is required.");
  }
  const isOffline = (error) => ["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "DATABASE_UNAVAILABLE"].includes(error?.original?.code || error?.parent?.code || error?.code);
  return Object.freeze({
    async findByEmail(email, { includePassword = false } = {}) {
      const attributes = ["id", "full_name", "email", "role_id", "is_master_admin", "is_active", "created_at", "updated_at"];
      if (includePassword) attributes.push("password_hash");
      try { return await User.findOne({ where: { email: normalizeEmail(email) }, attributes, raw: true }); }
      catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        return sqliteConnection.prepare("SELECT " + attributes.join(", ") + " FROM users WHERE lower(email) = lower(?) LIMIT 1").get(normalizeEmail(email)) || null;
      }
    },
    async findById(id) {
      const attributes = ["id", "full_name", "email", "role_id", "is_master_admin", "is_active", "created_at", "updated_at"];
      try { return await User.findByPk(id, { attributes, raw: true }); }
      catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        return sqliteConnection.prepare("SELECT " + attributes.join(", ") + " FROM users WHERE id = ? LIMIT 1").get(id) || null;
      }
    },
    async createPublicUser({ name, email, password_hash }) {
      const now = new Date().toISOString();
      return User.create({ full_name: name.trim(), email: normalizeEmail(email), password_hash, role_id: USER_ROLES.USER, is_master_admin: 0, is_active: 1, created_at: now, updated_at: now });
    },
    async updateProfile(id, { name }) {
      const values = { full_name: name, updated_at: new Date().toISOString() };
      const where = { id, role_id: { [Op.ne]: USER_ROLES.MASTER_ADMIN }, is_master_admin: 0 };
      if (!databaseRuntime || !sqliteConnection) {
        const [updated] = await User.update(values, { where });
        return updated > 0;
      }
      let current;
      try { current = await User.findByPk(id, { raw: true }); }
      catch (error) {
        const code = error?.original?.code || error?.parent?.code || error?.code;
        if (!["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "DATABASE_UNAVAILABLE"].includes(code)) throw error;
        current = sqliteConnection.prepare("SELECT * FROM users WHERE id = ?").get(id);
      }
      if (!current || Number(current.role_id) === USER_ROLES.MASTER_ADMIN || Number(current.is_master_admin) === 1) return false;
      const record = { ...current, ...values };
      const result = await databaseRuntime.executeWriteWithBackup({
        primaryDatabase, operation: "update-user-profile", writeOperation: "UPDATE",
        tableName: "users", recordKey: id, idempotencyKey: "user-profile:" + id + ":" + values.updated_at,
        payload: record,
        executePrimary: () => User.update(values, { where }),
        executeSqliteFallback: () => {
          const changed = sqliteConnection.prepare("UPDATE users SET full_name = ?, updated_at = ? WHERE id = ? AND role_id != ? AND is_master_admin = 0")
            .run(values.full_name, values.updated_at, id, USER_ROLES.MASTER_ADMIN);
          return [changed.changes];
        },
        mirror: (data) => Number(data?.[0]) > 0 ? { operation: "UPDATE", record, ownerUserId: id } : null,
      });
      return Number(result.data?.[0]) > 0;
    },
    async setActiveStatus(id, isActive) {
      const values = { is_active: isActive ? 1 : 0, updated_at: new Date().toISOString() };
      const where = { id, role_id: { [Op.ne]: USER_ROLES.MASTER_ADMIN }, is_master_admin: 0 };
      if (!databaseRuntime || !sqliteConnection) {
        const [updated] = await User.update(values, { where });
        return updated > 0;
      }
      let current;
      try { current = await User.findByPk(id, { raw: true }); }
      catch (error) {
        const code = error?.original?.code || error?.parent?.code || error?.code;
        if (!["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "DATABASE_UNAVAILABLE"].includes(code)) throw error;
        current = sqliteConnection.prepare("SELECT * FROM users WHERE id = ?").get(id);
      }
      if (!current || Number(current.role_id) === USER_ROLES.MASTER_ADMIN || Number(current.is_master_admin) === 1) return false;
      const record = { ...current, ...values };
      const result = await databaseRuntime.executeWriteWithBackup({
        primaryDatabase, operation: "set-user-active-status", writeOperation: "UPDATE",
        tableName: "users", recordKey: id, idempotencyKey: "user-status:" + id + ":" + values.updated_at,
        payload: record,
        executePrimary: () => User.update(values, { where }),
        executeSqliteFallback: () => {
          const changed = sqliteConnection.prepare("UPDATE users SET is_active = ?, updated_at = ? WHERE id = ? AND role_id != ? AND is_master_admin = 0")
            .run(values.is_active, values.updated_at, id, USER_ROLES.MASTER_ADMIN);
          return [changed.changes];
        },
        mirror: (data) => Number(data?.[0]) > 0 ? { operation: "UPDATE", record, ownerUserId: id } : null,
      });
      return Number(result.data?.[0]) > 0;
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
      try {
        return await User.findAndCountAll({
          where,
          attributes: ["id", "full_name", "email", "role_id", "is_master_admin", "is_active", "created_at"],
          limit: Math.min(100, Math.max(1, Number(limit) || 25)),
          offset: Math.max(0, Number(offset) || 0),
          order: [["id", "DESC"]],
          raw: true,
        });
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        const clauses = [], params = [];
        if (cleanSearch) { clauses.push("(lower(full_name) LIKE lower(?) OR lower(email) LIKE lower(?))"); params.push("%" + cleanSearch + "%", "%" + cleanSearch + "%"); }
        if (role === "admin") clauses.push("(is_master_admin = 1 OR role_id = " + USER_ROLES.MASTER_ADMIN + ")");
        else if (role === "user") clauses.push("(is_master_admin = 0 AND role_id != " + USER_ROLES.MASTER_ADMIN + ")");
        if (status === "active") clauses.push("is_active = 1");
        else if (status === "inactive") clauses.push("is_active = 0");
        const filter = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
        const count = sqliteConnection.prepare("SELECT COUNT(*) AS count FROM users" + filter).get(...params).count;
        const rows = sqliteConnection.prepare("SELECT id, full_name, email, role_id, is_master_admin, is_active, created_at FROM users" + filter + " ORDER BY id DESC LIMIT ? OFFSET ?")
          .all(...params, Math.min(100, Math.max(1, Number(limit) || 25)), Math.max(0, Number(offset) || 0));
        return { count, rows };
      }
    },
  });
}
