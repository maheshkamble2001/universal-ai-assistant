import { DataTypes } from "sequelize";
export function registerNotificationModels(sequelize) {
  if (!sequelize || typeof sequelize.define !== "function") throw new TypeError("A Supabase Sequelize connection is required.");
  const define = (name, tableName, attributes) => sequelize.models[name] || sequelize.define(name, attributes, { tableName, timestamps: false, freezeTableName: true });
  const AdminNotification = define("AdminNotification", "admin_notifications", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, user_id: { type: DataTypes.INTEGER, allowNull: false },
    notification_type: { type: DataTypes.TEXT, allowNull: false }, title: { type: DataTypes.TEXT, allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false }, metadata_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    is_read: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }, created_at: { type: DataTypes.TEXT, allowNull: false },
    read_at: { type: DataTypes.TEXT, allowNull: true },
  });
  const AuditLog = define("AuditLog", "audit_logs", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, actor_user_id: { type: DataTypes.INTEGER, allowNull: true },
    action: { type: DataTypes.TEXT, allowNull: false }, entity_type: { type: DataTypes.TEXT, allowNull: false },
    entity_id: { type: DataTypes.TEXT, allowNull: true }, outcome: { type: DataTypes.TEXT, allowNull: false, defaultValue: "SUCCESS" },
    metadata_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" }, created_at: { type: DataTypes.TEXT, allowNull: false },
  });
  const AdminNotificationPreference = define("AdminNotificationPreference", "admin_notification_preferences", {
    user_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    notification_type: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    muted_until: { type: DataTypes.TEXT, allowNull: true },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });
  return Object.freeze({ AdminNotification, AuditLog, AdminNotificationPreference });
}
