import db from "../../../config/database.js";

export function recordAuditEvent({
  actorUserId,
  action,
  entityType,
  entityId = null,
  outcome = "SUCCESS",
  metadata = {},
}) {
  if (!["SUCCESS", "FAILURE"].includes(outcome)) {
    throw new TypeError("Invalid audit outcome.");
  }
  const safeMetadata = metadata && typeof metadata === "object" && !Array.isArray(metadata)
    ? metadata
    : {};
  const result = db.prepare(`
    INSERT INTO audit_logs (
      actor_user_id, action, entity_type, entity_id, outcome, metadata_json
    ) VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    Number.isSafeInteger(Number(actorUserId)) ? Number(actorUserId) : null,
    String(action).slice(0, 100),
    String(entityType).slice(0, 100),
    entityId === null ? null : String(entityId).slice(0, 100),
    outcome,
    JSON.stringify(safeMetadata).slice(0, 4000),
  );
  return Number(result.lastInsertRowid);
}

export default recordAuditEvent;
