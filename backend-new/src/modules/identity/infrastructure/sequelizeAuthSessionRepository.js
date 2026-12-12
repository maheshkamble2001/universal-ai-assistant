import { Op } from "sequelize";

export function createSequelizeAuthSessionRepository({AuthSession, databaseRuntime = null, sqliteConnection = null, primaryDatabase = "neon"}={}) {
  const isOffline = (error) => ["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "DATABASE_UNAVAILABLE"].includes(error?.original?.code || error?.parent?.code || error?.code);
  if (!AuthSession || typeof AuthSession.create !== "function" || typeof AuthSession.update !== "function" || typeof AuthSession.findOne !== "function") {
    throw new TypeError("A registered Sequelize AuthSession model is required.");
  }

  return Object.freeze({
    async create(values) {
      if (!databaseRuntime || !sqliteConnection) return AuthSession.create(values);
      const result = await databaseRuntime.executeWriteWithBackup({
        primaryDatabase, operation: "create-auth-session", writeOperation: "INSERT",
        tableName: "auth_sessions", recordKey: values.id, idempotencyKey: "auth-session:create:" + values.id,
        payload: values, ownerUserId: values.user_id,
        executePrimary: () => AuthSession.create(values),
        executeSqliteFallback: () => {
          sqliteConnection.prepare("INSERT INTO auth_sessions (id, user_id, is_active, created_at, expires_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?)")
            .run(values.id, values.user_id, values.is_active, values.created_at, values.expires_at, values.revoked_at);
          return values;
        },
        mirror: () => ({ operation: "INSERT", record: values, ownerUserId: values.user_id }),
      });
      return result.data;
    },

    async findActive(id, userId) {
      try {
        return await AuthSession.findOne({
          where: { id, user_id: userId, is_active: 1 },
          attributes: ["id", "user_id", "expires_at"],
          raw: true,
        });
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        return sqliteConnection.prepare("SELECT id, user_id, expires_at FROM auth_sessions WHERE id = ? AND user_id = ? AND is_active = 1").get(id, userId) || null;
      }
    },

    async countActive() {
      try { return await AuthSession.count({ where: { is_active: 1 } }); }
      catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        return sqliteConnection.prepare("SELECT COUNT(*) AS count FROM auth_sessions WHERE is_active = 1").get().count;
      }
    },

    async listActiveForUser(userId) {
      try {
        return await AuthSession.findAll({
          where: { user_id: userId, is_active: 1 },
          attributes: ["id", "created_at", "expires_at"],
          order: [["created_at", "DESC"]],
          limit: 50,
          raw: true,
        });
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        return sqliteConnection.prepare("SELECT id, created_at, expires_at FROM auth_sessions WHERE user_id = ? AND is_active = 1 ORDER BY created_at DESC LIMIT 50").all(userId);
      }
    },

    async revoke(id, revokedAt) {
      const values = { is_active: 0, revoked_at: revokedAt };
      if (!databaseRuntime || !sqliteConnection) {
        const [count] = await AuthSession.update(values, { where: { id, is_active: 1 } });
        return count;
      }
      let current;
      try { current = await AuthSession.findOne({ where: { id }, raw: true }); }
      catch (error) {
        const code = error?.original?.code || error?.parent?.code || error?.code;
        if (!["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "DATABASE_UNAVAILABLE"].includes(code)) throw error;
        current = sqliteConnection.prepare("SELECT * FROM auth_sessions WHERE id = ?").get(id);
      }
      if (!current || Number(current.is_active) !== 1) return 0;
      const record = { ...current, ...values };
      const result = await databaseRuntime.executeWriteWithBackup({
        primaryDatabase, operation: "revoke-auth-session", writeOperation: "UPDATE",
        tableName: "auth_sessions", recordKey: id, idempotencyKey: "auth-session:revoke:" + id + ":" + revokedAt,
        payload: record, ownerUserId: current.user_id,
        executePrimary: () => AuthSession.update(values, { where: { id, is_active: 1 } }),
        executeSqliteFallback: () => {
          const changed = sqliteConnection.prepare("UPDATE auth_sessions SET is_active = 0, revoked_at = ? WHERE id = ? AND is_active = 1").run(revokedAt, id);
          return [changed.changes];
        },
        mirror: (data) => Number(data?.[0]) > 0 ? { operation: "UPDATE", record, ownerUserId: current.user_id } : null,
      });
      return Number(result.data?.[0]) || 0;
    },

    async revokeOthers(userId, currentSessionId, revokedAt) {
      return AuthSession.sequelize.transaction(async (transaction) => {
        const sessions = await AuthSession.findAll({
          where: {
            user_id: userId,
            is_active: 1,
            id: { [Op.ne]: currentSessionId },
          },
          attributes: ["id"],
          raw: true,
          transaction,
        });
        const ids = sessions.map((session) => session.id);
        if (ids.length) {
          await AuthSession.update(
            { is_active: 0, revoked_at: revokedAt },
            {
              where: { user_id: userId, is_active: 1, id: { [Op.in]: ids } },
              transaction,
            },
          );
        }
        return ids;
      });
    },
  });
}
