import { createHash } from "node:crypto";

export class ApprovalDomainError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "ApprovalDomainError";
    this.code = code;
  }
}

const RISK_LEVELS = new Set(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);
const TERMINAL_EXECUTION_STATES = new Set(["SUCCEEDED", "FAILED", "CANCELLED"]);

function requireNonEmptyString(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ApprovalDomainError(`${field} is required.`, "INVALID_INPUT");
  }

  return value.trim();
}

function normalizeTimestamp(value, field) {
  if (!(value instanceof Date) && typeof value !== "string") {
    throw new ApprovalDomainError(`${field} must be a valid timestamp.`, "INVALID_TIMESTAMP");
  }

  const timestamp = value instanceof Date ? value.getTime() : Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    throw new ApprovalDomainError(`${field} must be a valid timestamp.`, "INVALID_TIMESTAMP");
  }

  return new Date(timestamp).toISOString();
}

function canonicalize(value, depth = 0) {
  if (depth > 20) {
    throw new ApprovalDomainError("Plan nesting exceeds the maximum depth of 20.", "PLAN_TOO_DEEP");
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new ApprovalDomainError("Plan contains a non-finite number.", "INVALID_PLAN");
    }

    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item, depth + 1)).join(",")}]`;
  }

  if (typeof value === "object") {
    const prototype = Object.getPrototypeOf(value);

    if (prototype !== Object.prototype && prototype !== null) {
      throw new ApprovalDomainError("Plan must contain only plain JSON objects.", "INVALID_PLAN");
    }

    const keys = Object.keys(value).sort();

    return `{${keys.map((key) => {
      if (/^(password|secret|token|api_?key|access_?token|refresh_?token|private_?key|credential)$/i.test(key)) {
        throw new ApprovalDomainError("Approval plans must reference secrets, not contain secret values.", "SECRET_IN_PLAN");
      }
      if (value[key] === undefined) {
        throw new ApprovalDomainError("Plan must not contain undefined values.", "INVALID_PLAN");
      }

      return `${JSON.stringify(key)}:${canonicalize(value[key], depth + 1)}`;
    }).join(",")}}`;
  }

  throw new ApprovalDomainError("Plan contains a value that is not JSON-compatible.", "INVALID_PLAN");
}

function requirePlainObject(value, field) {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
  ) {
    throw new ApprovalDomainError(`${field} must be a plain object.`, "INVALID_INPUT");
  }

  return value;
}

export function computeApprovalPlanHash({
  requestType,
  target,
  action,
  plan,
  planVersion,
  riskLevel,
  requiredPermissions,
}) {
  const normalizedRequestType = requireNonEmptyString(requestType, "requestType");

  if (!Number.isSafeInteger(planVersion) || planVersion < 1) {
    throw new ApprovalDomainError("planVersion must be a positive integer.", "INVALID_PLAN_VERSION");
  }

  if (!RISK_LEVELS.has(riskLevel)) {
    throw new ApprovalDomainError("riskLevel is invalid.", "INVALID_RISK_LEVEL");
  }

  if (
    !Array.isArray(requiredPermissions) ||
    requiredPermissions.some((permission) => typeof permission !== "string" || !permission.trim())
  ) {
    throw new ApprovalDomainError("requiredPermissions must be an array of non-empty strings.", "INVALID_PERMISSIONS");
  }

  const normalizedPermissions = [...new Set(requiredPermissions.map((permission) => permission.trim()))].sort();

  const envelope = {
    requestType: normalizedRequestType,
    riskLevel,
    requiredPermissions: normalizedPermissions,
    target: requirePlainObject(target, "target"),
    action: requirePlainObject(action, "action"),
    plan: requirePlainObject(plan, "plan"),
    planVersion,
  };

  return createHash("sha256").update(canonicalize(envelope), "utf8").digest("hex");
}

export function createApprovalRequest(input) {
  requirePlainObject(input, "input");

  const requestId = requireNonEmptyString(input?.requestId, "requestId");
  const requestType = requireNonEmptyString(input?.requestType, "requestType");
  const requestedBy = requirePlainObject(input?.requestedBy, "requestedBy");
  const target = requirePlainObject(input?.target, "target");
  const action = requirePlainObject(input?.action, "action");
  const plan = requirePlainObject(input?.plan, "plan");
  const planVersion = input?.planVersion;

  requireNonEmptyString(requestedBy.type, "requestedBy.type");
  requireNonEmptyString(requestedBy.id, "requestedBy.id");

  if (!RISK_LEVELS.has(input?.riskLevel)) {
    throw new ApprovalDomainError("riskLevel must be LOW, MEDIUM, HIGH or CRITICAL.", "INVALID_RISK_LEVEL");
  }

  if (
    !Array.isArray(input?.requiredPermissions) ||
    input.requiredPermissions.some((permission) => typeof permission !== "string" || !permission.trim())
  ) {
    throw new ApprovalDomainError("requiredPermissions must be an array of non-empty strings.", "INVALID_PERMISSIONS");
  }

  const createdAt = normalizeTimestamp(input.createdAt, "createdAt");
  const expiresAt = normalizeTimestamp(input.expiresAt, "expiresAt");

  if (Date.parse(expiresAt) <= Date.parse(createdAt)) {
    throw new ApprovalDomainError("expiresAt must be later than createdAt.", "INVALID_EXPIRY");
  }

  const planHash = computeApprovalPlanHash({
    requestType,
    target,
    action,
    plan,
    planVersion,
    riskLevel: input.riskLevel,
    requiredPermissions: input.requiredPermissions,
  });

  return {
    requestId,
    requestType,
    requestedBy: { ...requestedBy },
    target: { ...target },
    action: { ...action },
    plan: { ...plan },
    planVersion,
    planHash,
    riskLevel: input.riskLevel,
    requiredPermissions: [...new Set(input.requiredPermissions.map((item) => item.trim()))],
    status: "PENDING_APPROVAL",
    createdAt,
    expiresAt,
    decision: null,
    execution: null,
  };
}

export function decideApproval(request, {
  approver,
  decision,
  reason = "",
  decidedAt = new Date(),
}) {
  if (!request || request.status !== "PENDING_APPROVAL") {
    throw new ApprovalDomainError("Only pending requests can be decided.", "INVALID_APPROVAL_STATE");
  }

  if (approver?.isMasterAdmin !== true || approver?.id === undefined || approver?.id === null) {
    throw new ApprovalDomainError("Only the authenticated Master Admin can decide this request.", "MASTER_ADMIN_REQUIRED");
  }

  if (!["APPROVE", "REJECT"].includes(decision)) {
    throw new ApprovalDomainError("decision must be APPROVE or REJECT.", "INVALID_DECISION");
  }

  const timestamp = normalizeTimestamp(decidedAt, "decidedAt");

  if (Date.parse(timestamp) >= Date.parse(request.expiresAt)) {
    throw new ApprovalDomainError("Approval request has expired.", "APPROVAL_EXPIRED");
  }

  if (typeof reason !== "string" || reason.length > 2000) {
    throw new ApprovalDomainError("reason must be a string of at most 2000 characters.", "INVALID_REASON");
  }

  return {
    ...request,
    status: decision === "APPROVE" ? "APPROVED" : "REJECTED",
    decision: {
      outcome: decision,
      approverId: String(approver.id),
      reason: reason.trim(),
      decidedAt: timestamp,
    },
  };
}

export function expireApprovalRequest(request, now = new Date()) {
  if (!request || !["PENDING_APPROVAL", "APPROVED"].includes(request.status)) {
    throw new ApprovalDomainError("Only pending or approved requests can expire.", "INVALID_APPROVAL_STATE");
  }

  const timestamp = normalizeTimestamp(now, "now");

  if (Date.parse(timestamp) < Date.parse(request.expiresAt)) {
    return request;
  }

  return {
    ...request,
    status: "EXPIRED",
    expiredAt: timestamp,
  };
}

export function authorizeApprovedPlan(request, proposedPlan, authorizedAt = new Date()) {
  if (!request || request.status !== "APPROVED") {
    throw new ApprovalDomainError("A valid approved request is required.", "APPROVAL_REQUIRED");
  }

  const timestamp = normalizeTimestamp(authorizedAt, "authorizedAt");

  if (Date.parse(timestamp) >= Date.parse(request.expiresAt)) {
    return {
      ...request,
      status: "EXPIRED",
      expiredAt: timestamp,
    };
  }

  const proposedHash = computeApprovalPlanHash({
    requestType: proposedPlan?.requestType,
    target: proposedPlan?.target,
    action: proposedPlan?.action,
    plan: proposedPlan?.plan,
    planVersion: proposedPlan?.planVersion,
    riskLevel: proposedPlan?.riskLevel,
    requiredPermissions: proposedPlan?.requiredPermissions,
  });

  if (proposedHash !== request.planHash) {
    return {
      ...request,
      status: "INVALIDATED",
      invalidatedAt: timestamp,
    };
  }

  return {
    ...request,
    status: "EXECUTION_AUTHORIZED",
    execution: {
      authorizedAt: timestamp,
      planHash: proposedHash,
    },
  };
}

export function startApprovedExecution(request, startedAt = new Date()) {
  if (!request || request.status !== "EXECUTION_AUTHORIZED") {
    throw new ApprovalDomainError("Execution must be authorized before it starts.", "EXECUTION_NOT_AUTHORIZED");
  }

  const timestamp = normalizeTimestamp(startedAt, "startedAt");

  if (Date.parse(timestamp) >= Date.parse(request.expiresAt)) {
    throw new ApprovalDomainError("Approval expired before execution started.", "APPROVAL_EXPIRED");
  }

  return {
    ...request,
    status: "EXECUTING",
    execution: {
      ...request.execution,
      startedAt: timestamp,
    },
  };
}

export function finishApprovedExecution(request, outcome, completedAt = new Date()) {
  if (!request || request.status !== "EXECUTING") {
    throw new ApprovalDomainError("Only executing requests can be completed.", "INVALID_EXECUTION_STATE");
  }

  if (!TERMINAL_EXECUTION_STATES.has(outcome)) {
    throw new ApprovalDomainError("outcome must be SUCCEEDED, FAILED or CANCELLED.", "INVALID_EXECUTION_OUTCOME");
  }

  return {
    ...request,
    status: outcome,
    execution: {
      ...request.execution,
      outcome,
      completedAt: normalizeTimestamp(completedAt, "completedAt"),
    },
  };
}
