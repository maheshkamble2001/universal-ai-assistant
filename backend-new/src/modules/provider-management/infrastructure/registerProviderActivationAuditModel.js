import { DataTypes, Sequelize } from "sequelize";

/**
 * Reuses the existing Supabase audit_logs table. This only registers a Sequelize
 * model; it never creates, syncs, or alters database schema.
 */
export function registerProviderActivationAuditModel(supabase) {
  if (!(supabase instanceof Sequelize)) {
    throw new TypeError("A Supabase Sequelize connection is required.");
  }
  const AuditLog = supabase.models.ProviderActivationAuditLog || supabase.define(
    "ProviderActivationAuditLog",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      actor_user_id: { type: DataTypes.INTEGER, allowNull: true },
      action: { type: DataTypes.TEXT, allowNull: false },
      entity_type: { type: DataTypes.TEXT, allowNull: false },
      entity_id: { type: DataTypes.TEXT, allowNull: true },
      outcome: { type: DataTypes.TEXT, allowNull: false, defaultValue: "SUCCESS" },
      metadata_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
      created_at: { type: DataTypes.TEXT, allowNull: false },
    },
    { tableName: "audit_logs", timestamps: false, freezeTableName: true },
  );

  const record = async function recordProviderActivationAudit(event) {
    const metadata = event?.metadata && typeof event.metadata === "object" && !Array.isArray(event.metadata)
      ? event.metadata
      : {};
    await AuditLog.create({
      actor_user_id: event?.actorUserId == null || event.actorUserId === "" ? null : (Number.isSafeInteger(Number(event.actorUserId)) ? Number(event.actorUserId) : null),
      action: String(event?.action || "PROVIDER_ACTIVATION_CHANGED").slice(0, 100),
      entity_type: "AI_PROVIDER",
      entity_id: event?.entityId == null ? null : String(event.entityId).slice(0, 100),
      outcome: event?.outcome === "FAILURE" ? "FAILURE" : "SUCCESS",
      metadata_json: JSON.stringify(metadata).slice(0, 4000),
      created_at: new Date().toISOString(),
    });
  };
  return Object.freeze({ AuditLog, record });
}
