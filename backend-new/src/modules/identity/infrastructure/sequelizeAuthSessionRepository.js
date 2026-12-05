import { Op } from "sequelize";

export function createSequelizeAuthSessionRepository({AuthSession}={}) {
  if (!AuthSession || typeof AuthSession.create !== "function" || typeof AuthSession.update !== "function" || typeof AuthSession.findOne !== "function") {
    throw new TypeError("A registered Sequelize AuthSession model is required.");
  }

  return Object.freeze({
    async create(values) {
      return AuthSession.create(values);
    },

    async findActive(id, userId) {
      return AuthSession.findOne({
        where: { id, user_id: userId, is_active: 1 },
        attributes: ["id", "user_id", "expires_at"],
        raw: true,
      });
    },

    async countActive() {
      return AuthSession.count({ where: { is_active: 1 } });
    },

    async countActive() { return AuthSession.count({ where: { is_active: 1 } }); },

    async listActiveForUser(userId) {
      return AuthSession.findAll({
        where: { user_id: userId, is_active: 1 },
        attributes: ["id", "created_at", "expires_at"],
        order: [["created_at", "DESC"]],
        limit: 50,
        raw: true,
      });
    },

    async revoke(id, revokedAt) {
      const [count] = await AuthSession.update(
        { is_active: 0, revoked_at: revokedAt },
        { where: { id, is_active: 1 } },
      );
      return count;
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
