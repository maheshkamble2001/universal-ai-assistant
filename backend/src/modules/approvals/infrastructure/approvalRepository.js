import db from "../../../config/database.js";

function parseJson(value, field, fallback = null) {
  if (value === null || value === undefined) {
    return fallback;
  }

  try {
    return JSON.parse(value);
  } catch {
    throw new Error(`Stored approval data is invalid: ${field}.`);
  }
}

function mapApprovalRow(row) {
  if (!row) return null;

  return {
    requestId: row.id,
    requestType: row.request_type,
    requestedBy: {
      type: row.requested_by_type,
      id: row.requested_by_id,
    },
    target: parseJson(row.target_json, "target"),
    action: parseJson(row.action_json, "action"),
    plan: parseJson(row.plan_json, "plan"),
    planVersion: row.plan_version,
    planHash: row.plan_hash,
    riskLevel: row.risk_level,
    requiredPermissions: parseJson(row.required_permissions_json, "requiredPermissions", []),
    status: row.status,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    decision: parseJson(row.decision_json, "decision"),
    execution: parseJson(row.execution_json, "execution"),
    ...(row.expired_at ? { expiredAt: row.expired_at } : {}),
    ...(row.invalidated_at ? { invalidatedAt: row.invalidated_at } : {}),
  };
}

function insertEvent(statement, {
  requestId,
  eventType,
  actorType,
  actorId,
  details = {},
  createdAt,
}) {
  statement.run(
    requestId,
    eventType,
    actorType,
    String(actorId),
    JSON.stringify(details),
    createdAt,
  );
}

function insertEvent({
  requestId,
  eventType,
  actorType,
  actorId,
  details = {},
  createdAt,
}) {
  db.prepare(`
    INSERT INTO approval_events (
      approval_request_id,
      event_type,
      actor_type,
      actor_id,
      details_json,
      created_at
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    requestId,
    eventType,
    actorType,
    String(actorId),
    JSON.stringify(details),
    createdAt,
  );
}

export function createApprovalRecord(request) {
  const persist = db.transaction(() => {
    db.prepare(`
      INSERT INTO approval_requests (
        id,
        request_type,
        requested_by_type,
        requested_by_id,
        target_json,
        action_json,
        plan_json,
        plan_version,
        plan_hash,
        risk_level,
        required_permissions_json,
        status,
        created_at,
        expires_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      request.requestId,
      request.requestType,
      request.requestedBy.type,
      request.requestedBy.id,
      JSON.stringify(request.target),
      JSON.stringify(request.action),
      JSON.stringify(request.plan),
      request.planVersion,
      request.planHash,
      request.riskLevel,
      JSON.stringify(request.requiredPermissions),
      request.status,
      request.createdAt,
      request.expiresAt,
    );

    insertEvent({
      requestId: request.requestId,
      eventType: "REQUEST_CREATED",
      actorType: request.requestedBy.type,
      actorId: request.requestedBy.id,
      details: {
        requestType: request.requestType,
        riskLevel: request.riskLevel,
        planHash: request.planHash,
      },
      createdAt: request.createdAt,
    });
  });

  persist();
  return getApprovalById(request.requestId);
}

export function getApprovalById(requestId) {
  const row = db.prepare(`
    SELECT *
    FROM approval_requests
    WHERE id = ?
  `).get(requestId);

  return mapApprovalRow(row);
}

export function listApprovals({
  requesterId,
  isMasterAdmin,
  status,
  limit,
  offset,
}) {
  const conditions = [];
  const params = [];

  if (!isMasterAdmin) {
    conditions.push("requested_by_id = ?");
    params.push(String(requesterId));
  }

  if (status) {
    conditions.push("status = ?");
    params.push(status);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const total = db.prepare(`
    SELECT COUNT(*) AS total
    FROM approval_requests
    ${whereClause}
  `).get(...params).total;

  const rows = db.prepare(`
    SELECT *
    FROM approval_requests
    ${whereClause}
    ORDER BY created_at DESC, id DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  return {
    data: rows.map(mapApprovalRow),
    total,
  };
}

export function updateApprovalLifecycle({
  request,
  expectedStatus,
  eventType,
  actorType,
  actorId,
  details = {},
  occurredAt = new Date().toISOString(),
}) {
  const persist = db.transaction(() => {
    const result = db.prepare(`
      UPDATE approval_requests
      SET
        status = ?,
        decision_json = ?,
        execution_json = ?,
        expired_at = ?,
        invalidated_at = ?
      WHERE id = ? AND status = ?
    `).run(
      request.status,
      request.decision ? JSON.stringify(request.decision) : null,
      request.execution ? JSON.stringify(request.execution) : null,
      request.expiredAt || null,
      request.invalidatedAt || null,
      request.requestId,
      expectedStatus,
    );

    if (result.changes !== 1) {
      return false;
    }

    insertEvent(insertEventStatement, {
      requestId: request.requestId,
      eventType,
      actorType,
      actorId,
      details: {
        ...details,
        previousStatus: expectedStatus,
        status: request.status,
        planHash: request.planHash,
      },
      createdAt: occurredAt,
    });

    return true;
  });

  return persist();
}

export function expireOverdueApprovals(now = new Date()) {
  const timestamp = now.toISOString();

  const expire = db.transaction(() => {
    const overdue = db.prepare(`
      SELECT id, status
      FROM approval_requests
      WHERE status IN ('PENDING_APPROVAL', 'APPROVED')
        AND expires_at <= ?
    `).all(timestamp);

    const update = db.prepare(`
      UPDATE approval_requests
      SET status = 'EXPIRED', expired_at = ?
      WHERE id = ? AND status = ?
    `);

    for (const row of overdue) {
      const result = update.run(timestamp, row.id, row.status);

      if (result.changes === 1) {
        insertEvent(insertEventStatement, {
          requestId: row.id,
          eventType: "REQUEST_EXPIRED",
          actorType: "SYSTEM_SERVICE",
          actorId: "approval-expiry",
          details: { previousStatus: row.status, status: "EXPIRED" },
          createdAt: timestamp,
        });
      }
    }

    return overdue.length;
  });

  return expire();
}

export function listApprovalEvents(requestId) {
  return db.prepare(`
    SELECT
      id,
      approval_request_id AS requestId,
      event_type AS eventType,
      actor_type AS actorType,
      actor_id AS actorId,
      details_json AS detailsJson,
      created_at AS createdAt
    FROM approval_events
    WHERE approval_request_id = ?
    ORDER BY created_at ASC, id ASC
  `).all(requestId).map((event) => ({
    ...event,
    details: parseJson(event.detailsJson, "event.details", {}),
    detailsJson: undefined,
  }));
}

export default {
  createApprovalRecord,
  getApprovalById,
  listApprovals,
  updateApprovalLifecycle,
  expireOverdueApprovals,
  listApprovalEvents,
};
