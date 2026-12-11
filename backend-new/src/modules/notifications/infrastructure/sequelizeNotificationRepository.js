import { Op } from "sequelize";
function parseJson(value) { if (!value) return {}; if (typeof value === "object") return value; try { return JSON.parse(value); } catch { return {}; } }
function mapNotification(row) {
  const v = row.get({ plain: true });
  return { id: v.id, notificationType: v.notification_type, title: v.title, message: v.message, metadata: parseJson(v.metadata_json), isRead: Number(v.is_read) === 1 || v.is_read === true, createdAt: v.created_at, readAt: v.read_at || null };
}
function mapRecovery(row) {
  const v = row.get({ plain: true }), m = parseJson(v.metadata_json);
  const ids = m.notificationIds ?? m.notification_ids ?? m.recoveredNotificationIds ?? m.ids ?? [];
  return { id: v.id, actorUserId: v.actor_user_id ?? null, actorName: m.actorName ?? m.actor_name ?? m.adminName ?? (v.actor_user_id ? `Admin #${v.actor_user_id}` : "System"), notificationIds: Array.isArray(ids) ? ids : [], reason: m.reason ?? m.recoveryReason ?? m.recovery_reason ?? "", createdAt: v.created_at, action: v.action };
}
export function createSequelizeNotificationRepository({ AdminNotification, AuditLog, AdminNotificationPreference } = {}) {
  if (!AdminNotification || !AuditLog || !AdminNotificationPreference) throw new TypeError("Supabase notification, preference and audit models are required.");
  return Object.freeze({
    async listNotifications({ userId, page, pageSize, status, type, search }) {
      const where = { user_id: userId };
      if (status === "unread") where.is_read = 0;
      if (status === "read") where.is_read = 1;
      if (type !== "all") where.notification_type = type;
      if (search) where[Op.or] = [{ title: { [Op.iLike]: `%${search}%` } }, { message: { [Op.iLike]: `%${search}%` } }, { notification_type: { [Op.iLike]: `%${search}%` } }];
      const [result, unreadCount] = await Promise.all([
        AdminNotification.findAndCountAll({ where, order: [["created_at", "DESC"], ["id", "DESC"]], limit: pageSize, offset: (page - 1) * pageSize }),
        AdminNotification.count({ where: { user_id: userId, is_read: 0 } }),
      ]);
      return { items: result.rows.map(mapNotification), total: Number(result.count), unreadCount: Number(unreadCount) };
    },
    async listPreferences({ userId }) {
      const [types, saved] = await Promise.all([
        AdminNotification.findAll({ attributes: ["notification_type"], group: ["notification_type"], raw: true }),
        AdminNotificationPreference.findAll({ where: { user_id: userId }, raw: true }),
      ]);
      const byType = new Map(saved.map(row => [row.notification_type, row]));
      const notificationTypes = new Set([
        ...types.map(row => row.notification_type),
        ...saved.map(row => row.notification_type),
      ]);
      return [...notificationTypes].sort().map(type => {
        const preference = byType.get(type);
        return {
          notificationType: type,
          enabled: preference ? Number(preference.is_enabled) === 1 || preference.is_enabled === true : true,
          mutedUntil: preference?.muted_until || null,
        };
      });
    },
    async updatePreference({ userId, notificationType, enabled, mutedUntil }) {
      const now = new Date().toISOString();
      const [row, created] = await AdminNotificationPreference.findOrCreate({
        where: { user_id: userId, notification_type: notificationType },
        defaults: { user_id: userId, notification_type: notificationType, is_enabled: enabled ? 1 : 0, muted_until: mutedUntil, updated_at: now },
      });
      if (!created) await row.update({ is_enabled: enabled ? 1 : 0, muted_until: mutedUntil, updated_at: now });
      return this.listPreferences({ userId });
    },
    async listRecoveryHistory({ page, limit, search }) {
      const where = { action: { [Op.iLike]: "%recover%" }, entity_type: { [Op.iLike]: "%notification%" } };
      if (search) where[Op.and] = [{ [Op.or]: [
        { metadata_json: { [Op.iLike]: `%${search}%` } }, { entity_id: { [Op.iLike]: `%${search}%` } },
        { actor_user_id: Number.isSafeInteger(Number(search)) ? Number(search) : -1 },
      ] }];
      const result = await AuditLog.findAndCountAll({ where, order: [["created_at", "DESC"], ["id", "DESC"]], limit, offset: (page - 1) * limit });
      return { items: result.rows.map(mapRecovery), total: Number(result.count) };
    },
  });
}
