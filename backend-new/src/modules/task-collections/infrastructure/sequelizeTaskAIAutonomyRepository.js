function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function now() { return new Date().toISOString(); }

export function createSequelizeTaskAIAutonomyRepository({ TaskAIAutonomySetting, TaskAIAuditLog } = {}) {
  if (!TaskAIAutonomySetting || !TaskAIAuditLog) {
    throw new TypeError("AI autonomy settings and audit Sequelize models are required.");
  }
  return Object.freeze({
    async getForUser(userId) {
      const row = await TaskAIAutonomySetting.findOne({
        where: { user_id: userId },
        attributes: ["enabled", "actions"],
      });
      if (!row) return null;
      const value = plain(row);
      return { enabled: value.enabled === true, actions: value.actions || {} };
    },
    async saveForUser(userId, { enabled, actions }) {
      const timestamp = now();
      const [row] = await TaskAIAutonomySetting.findOrCreate({
        where: { user_id: userId },
        defaults: {
          user_id: userId, enabled: enabled === true, actions: actions || {},
          created_at: timestamp, updated_at: timestamp,
        },
      });
      await row.update({ enabled: enabled === true, actions: actions || {}, updated_at: timestamp });
      const value = plain(row);
      return { enabled: value.enabled === true, actions: value.actions || {} };
    },
    async record(event) {
      const timestamp = now();
      return plain(await TaskAIAuditLog.create({
        actor_user_id: event.actorUserId,
        collection_id: event.collectionId,
        task_id: event.taskId ?? null,
        action: event.action,
        source: event.source,
        request_id: event.requestId ?? null,
        permission: event.permission,
        outcome: event.outcome,
        error_code: event.errorCode ?? null,
        occurred_at: event.occurredAt || timestamp,
        created_at: timestamp,
      }));
    },
  });
}
