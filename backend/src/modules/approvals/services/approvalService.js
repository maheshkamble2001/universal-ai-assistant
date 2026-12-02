import { randomUUID } from "node:crypto";

import {
  createApprovalRequest,
  decideApproval,
  authorizeApprovedPlan,
  startApprovedExecution,
  finishApprovedExecution,
  ApprovalDomainError,
} from "../domain/approvalLifecycle.js";
import {
  createApprovalRecord,
  getApprovalById,
  listApprovals,
  updateApprovalLifecycle,
  expireOverdueApprovals,
  listApprovalEvents,
} from "../infrastructure/approvalRepository.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../../core/errors/AppError.js";

const MAX_EXPIRY_MINUTES = 24 * 60;
const DEFAULT_EXPIRY_MINUTES = 60;
const MAX_PAGE_SIZE = 100;

function translateDomainError(error) {
  if (!(error instanceof ApprovalDomainError)) {
    throw error;
  }

  if (["MASTER_ADMIN_REQUIRED"].includes(error.code)) {
    throw new ForbiddenError(error.message);
  }

  if (["INVALID_APPROVAL_STATE", "APPROVAL_EXPIRED", "APPROVAL_REQUIRED"].includes(error.code)) {
    throw new ConflictError(error.message, { reason: error.code });
  }

  throw new BadRequestError(error.message, { reason: error.code });
}

function assertValidExpiryMinutes(value) {
  const minutes = value ?? DEFAULT_EXPIRY_MINUTES;

  if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > MAX_EXPIRY_MINUTES) {
    throw new BadRequestError(`expiresInMinutes must be an integer between 1 and ${MAX_EXPIRY_MINUTES}.`);
  }

  return minutes;
}

export async function submitApprovalRequest(input, requester) {
  const createdAt = new Date();
  const expiresInMinutes = assertValidExpiryMinutes(input.expiresInMinutes);
  const expiresAt = new Date(createdAt.getTime() + expiresInMinutes * 60_000);

  try {
    const request = createApprovalRequest({
      requestId: randomUUID(),
      requestType: input.requestType,
      requestedBy: {
        type: "USER",
        id: String(requester.id),
      },
      target: input.target,
      action: input.action,
      plan: input.plan,
      planVersion: input.planVersion,
      riskLevel: input.riskLevel,
      requiredPermissions: input.requiredPermissions,
      createdAt,
      expiresAt,
    });

    return await createApprovalRecord(request);
  } catch (error) {
    translateDomainError(error);
  }
}

export async function getApprovalRequest(requestId, requester) {
  await expireOverdueApprovals();

  const request = await getApprovalById(requestId);

  if (!request) {
    throw new NotFoundError("Approval request not found.");
  }

  if (!requester.isMasterAdmin && request.requestedBy.id !== String(requester.id)) {
    throw new ForbiddenError("You cannot access this approval request.");
  }

  return request;
}

export async function getApprovalRequestEvents(requestId, requester) {
  const request = await getApprovalRequest(requestId, requester);

  return listApprovalEvents(request.requestId);
}

export async function getApprovalRequests({
  requester,
  status,
  page = 1,
  limit = 20,
}) {
  await expireOverdueApprovals();

  if (!Number.isSafeInteger(page) || page < 1) {
    throw new BadRequestError("page must be a positive integer.");
  }

  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    throw new BadRequestError(`limit must be between 1 and ${MAX_PAGE_SIZE}.`);
  }

  const result = await listApprovals({
    requesterId: requester.id,
    isMasterAdmin: requester.isMasterAdmin === true,
    status,
    limit,
    offset: (page - 1) * limit,
  });

  return {
    ...result,
    pagination: {
      page,
      limit,
      total: result.total,
      totalPages: Math.ceil(result.total / limit),
    },
  };
}

export async function decideApprovalRequest(requestId, input, approver) {
  await expireOverdueApprovals();

  const current = await getApprovalById(requestId);

  if (!current) {
    throw new NotFoundError("Approval request not found.");
  }

  try {
    const updated = decideApproval(current, {
      approver: {
        id: approver.id,
        isMasterAdmin: approver.isMasterAdmin === true,
      },
      decision: input.decision,
      reason: input.reason ?? "",
      decidedAt: new Date(),
    });

    const saved = await updateApprovalLifecycle({
      request: updated,
      expectedStatus: "PENDING_APPROVAL",
      eventType: input.decision === "APPROVE" ? "REQUEST_APPROVED" : "REQUEST_REJECTED",
      actorType: "MASTER_ADMIN",
      actorId: approver.id,
      details: {
        reason: updated.decision.reason,
        planHash: current.planHash,
      },
      occurredAt: updated.decision.decidedAt,
    });

    if (!saved) {
      throw new ConflictError("Approval request was already changed. Refresh and try again.");
    }

    return await getApprovalById(requestId);
  } catch (error) {
    translateDomainError(error);
  }
}


function requireInternalActor(actor) {
  if (
    !actor ||
    !["SYSTEM_SERVICE", "DEVICE_AGENT"].includes(actor.type) ||
    (typeof actor.id !== "string" && typeof actor.id !== "number") ||
    String(actor.id).trim() === ""
  ) {
    throw new ForbiddenError("A trusted internal execution actor is required.");
  }

  return { type: actor.type, id: String(actor.id) };
}

export async function authorizeApprovalExecution(requestId, proposedPlan, actor) {
  const internalActor = requireInternalActor(actor);
  const current = await getApprovalById(requestId);

  if (!current) {
    throw new NotFoundError("Approval request not found.");
  }

  try {
    const updated = authorizeApprovedPlan(current, proposedPlan, new Date());
    const invalidated = updated.status === "INVALIDATED";
    const expired = updated.status === "EXPIRED";

    const saved = await updateApprovalLifecycle({
      request: updated,
      expectedStatus: "APPROVED",
      eventType: invalidated
        ? "APPROVAL_INVALIDATED"
        : expired
          ? "REQUEST_EXPIRED"
          : "EXECUTION_AUTHORIZED",
      actorType: internalActor.type,
      actorId: internalActor.id,
      details: {
        suppliedPlanHash: invalidated ? undefined : updated.execution?.planHash,
      },
      occurredAt: invalidated
        ? updated.invalidatedAt
        : expired
          ? updated.expiredAt
          : updated.execution.authorizedAt,
    });

    if (!saved) {
      throw new ConflictError("Approval request changed before execution authorization.");
    }

    if (invalidated) {
      throw new ConflictError("Approval was invalidated because the proposed plan changed.");
    }

    if (expired) {
      throw new ConflictError("Approval request has expired.");
    }

    return await getApprovalById(requestId);
  } catch (error) {
    translateDomainError(error);
  }
}

export async function markApprovalExecutionStarted(requestId, actor) {
  const internalActor = requireInternalActor(actor);
  const current = await getApprovalById(requestId);

  if (!current) {
    throw new NotFoundError("Approval request not found.");
  }

  try {
    const updated = startApprovedExecution(current, new Date());
    const saved = await updateApprovalLifecycle({
      request: updated,
      expectedStatus: "EXECUTION_AUTHORIZED",
      eventType: "EXECUTION_STARTED",
      actorType: internalActor.type,
      actorId: internalActor.id,
      occurredAt: updated.execution.startedAt,
    });

    if (!saved) {
      throw new ConflictError("Approval execution state changed before it could start.");
    }

    return await getApprovalById(requestId);
  } catch (error) {
    translateDomainError(error);
  }
}

export async function completeApprovalExecution(requestId, outcome, actor) {
  const internalActor = requireInternalActor(actor);
  const current = await getApprovalById(requestId);

  if (!current) {
    throw new NotFoundError("Approval request not found.");
  }

  try {
    const updated = finishApprovedExecution(current, outcome, new Date());
    const saved = await updateApprovalLifecycle({
      request: updated,
      expectedStatus: "EXECUTING",
      eventType: `EXECUTION_${outcome}`,
      actorType: internalActor.type,
      actorId: internalActor.id,
      occurredAt: updated.execution.completedAt,
    });

    if (!saved) {
      throw new ConflictError("Approval execution state changed before completion.");
    }

    return await getApprovalById(requestId);
  } catch (error) {
    translateDomainError(error);
  }
}

export function getApprovalServiceLimits() {
  return {
    defaultExpiryMinutes: DEFAULT_EXPIRY_MINUTES,
    maxExpiryMinutes: MAX_EXPIRY_MINUTES,
    maxPageSize: MAX_PAGE_SIZE,
  };
}
