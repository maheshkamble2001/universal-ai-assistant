import { Op } from "sequelize";
import { getApplicationModels } from "../../../database/models/applicationModels.js";

function parseJson(value, field, fallback = null) {
  if (value === null || value === undefined) return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    throw new Error(`Stored approval data is invalid: ${field}.`);
  }
}

function mapApprovalRow(row) {
  if (!row) return null;
  const value = typeof row.get === "function" ? row.get({ plain: true }) : row;
  return {
    requestId: value.id,
    requestType: value.request_type,
    requestedBy: { type: value.requested_by_type, id: value.requested_by_id },
    target: parseJson(value.target_json, "target"),
    action: parseJson(value.action_json, "action"),
    plan: parseJson(value.plan_json, "plan"),
    planVersion: value.plan_version,
    planHash: value.plan_hash,
    riskLevel: value.risk_level,
    requiredPermissions: parseJson(value.required_permissions_json, "requiredPermissions", []),
    status: value.status,
    createdAt: value.created_at,
    expiresAt: value.expires_at,
    decision: parseJson(value.decision_json, "decision"),
    execution: parseJson(value.execution_json, "execution"),
    ...(value.expired_at ? { expiredAt: value.expired_at } : {}),
    ...(value.invalidated_at ? { invalidatedAt: value.invalidated_at } : {}),
  };
}

async function insertEvent(models, transaction, {
  requestId, eventType, actorType, actorId, details = {}, createdAt,
}) {
  await models.ApprovalEvent.create({
    approval_request_id: requestId,
    event_type: eventType,
    actor_type: actorType,
    actor_id: String(actorId),
    details_json: JSON.stringify(details),
    created_at: createdAt,
  }, { transaction });
}

export async function createApprovalRecord(request) {
  const models = getApplicationModels().supabase;
  await models.ApprovalRequest.sequelize.transaction(async (transaction) => {
    await models.ApprovalRequest.create({
      id: request.requestId,
      request_type: request.requestType,
      requested_by_type: request.requestedBy.type,
      requested_by_id: request.requestedBy.id,
      target_json: JSON.stringify(request.target),
      action_json: JSON.stringify(request.action),
      plan_json: JSON.stringify(request.plan),
      plan_version: request.planVersion,
      plan_hash: request.planHash,
      risk_level: request.riskLevel,
      required_permissions_json: JSON.stringify(request.requiredPermissions),
      status: request.status,
      created_at: request.createdAt,
      expires_at: request.expiresAt,
      created_record_at: new Date().toISOString(),
    }, { transaction });

    await insertEvent(models, transaction, {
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
  return getApprovalById(request.requestId);
}

export async function getApprovalById(requestId) {
  const { ApprovalRequest } = getApplicationModels().supabase;
  const row = await ApprovalRequest.findByPk(requestId);
  return mapApprovalRow(row);
}

export async function listApprovals({
  requesterId, isMasterAdmin, status, limit, offset,
}) {
  const { ApprovalRequest } = getApplicationModels().supabase;
  const where = {};
  if (!isMasterAdmin) where.requested_by_id = String(requesterId);
  if (status) where.status = status;

  const result = await ApprovalRequest.findAndCountAll({
    where,
    order: [["created_at", "DESC"], ["id", "DESC"]],
    limit,
    offset,
  });

  return {
    data: result.rows.map(mapApprovalRow),
    total: Number(result.count),
  };
}

export async function updateApprovalLifecycle({
  request, expectedStatus, eventType, actorType, actorId,
  details = {}, occurredAt = new Date().toISOString(),
}) {
  const models = getApplicationModels().supabase;
  return models.ApprovalRequest.sequelize.transaction(async (transaction) => {
    const [updatedRows] = await models.ApprovalRequest.update({
      status: request.status,
      decision_json: request.decision ? JSON.stringify(request.decision) : null,
      execution_json: request.execution ? JSON.stringify(request.execution) : null,
      expired_at: request.expiredAt || null,
      invalidated_at: request.invalidatedAt || null,
    }, {
      where: { id: request.requestId, status: expectedStatus },
      transaction,
    });

    if (updatedRows !== 1) return false;

    await insertEvent(models, transaction, {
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
}

export async function expireOverdueApprovals(now = new Date()) {
  const models = getApplicationModels().supabase;
  const timestamp = now.toISOString();

  return models.ApprovalRequest.sequelize.transaction(async (transaction) => {
    const overdue = await models.ApprovalRequest.findAll({
      attributes: ["id", "status"],
      where: {
        status: { [Op.in]: ["PENDING_APPROVAL", "APPROVED"] },
        expires_at: { [Op.lte]: timestamp },
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    let expiredCount = 0;
    for (const row of overdue) {
      const [updatedRows] = await models.ApprovalRequest.update({
        status: "EXPIRED",
        expired_at: timestamp,
      }, {
        where: { id: row.id, status: row.status },
        transaction,
      });

      if (updatedRows === 1) {
        expiredCount += 1;
        await insertEvent(models, transaction, {
          requestId: row.id,
          eventType: "REQUEST_EXPIRED",
          actorType: "SYSTEM_SERVICE",
          actorId: "approval-expiry",
          details: { previousStatus: row.status, status: "EXPIRED" },
          createdAt: timestamp,
        });
      }
    }
    return expiredCount;
  });
}

export async function listApprovalEvents(requestId) {
  const { ApprovalEvent } = getApplicationModels().supabase;
  const rows = await ApprovalEvent.findAll({
    where: { approval_request_id: requestId },
    order: [["created_at", "ASC"], ["id", "ASC"]],
    raw: true,
  });

  return rows.map((event) => ({
    id: event.id,
    requestId: event.approval_request_id,
    eventType: event.event_type,
    actorType: event.actor_type,
    actorId: event.actor_id,
    createdAt: event.created_at,
    details: parseJson(event.details_json, "event.details", {}),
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
