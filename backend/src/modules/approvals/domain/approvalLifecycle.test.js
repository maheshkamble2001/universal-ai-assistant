import test from "node:test";
import assert from "node:assert/strict";

import {
  ApprovalDomainError,
  authorizeApprovedPlan,
  computeApprovalPlanHash,
  createApprovalRequest,
  decideApproval,
  expireApprovalRequest,
  finishApprovedExecution,
  startApprovedExecution,
} from "./approvalLifecycle.js";

const BASE_TIME = "2026-11-17T10:00:00.000Z";
const EXPIRY_TIME = "2026-11-17T11:00:00.000Z";

function createRequest(overrides = {}) {
  return createApprovalRequest({
    requestId: "approval-001",
    requestType: "LIBRARY_INSTALL",
    requestedBy: { type: "USER", id: "user-10" },
    target: { deviceId: "device-01", operatingSystem: "windows" },
    action: { operation: "INSTALL", packageId: "Git.Git" },
    plan: { version: "2.0.0", source: "winget", scope: "user" },
    planVersion: 1,
    riskLevel: "MEDIUM",
    requiredPermissions: ["library.install", "library.install"],
    createdAt: BASE_TIME,
    expiresAt: EXPIRY_TIME,
    ...overrides,
  });
}

function approve(request, decidedAt = "2026-11-17T10:10:00.000Z") {
  return decideApproval(request, {
    approver: { id: 1, isMasterAdmin: true },
    decision: "APPROVE",
    reason: "Reviewed exact installation plan.",
    decidedAt,
  });
}

test("creates a pending request with a stable plan hash", () => {
  const request = createRequest();

  assert.equal(request.status, "PENDING_APPROVAL");
  assert.match(request.planHash, /^[a-f0-9]{64}$/);
  assert.deepEqual(request.requiredPermissions, ["library.install"]);
  assert.equal(request.decision, null);
});

test("canonical plan hash is independent of object key order", () => {
  const first = computeApprovalPlanHash({
    requestType: "CONFIG_CHANGE",
    target: { deviceId: "device-01", os: "windows" },
    action: { operation: "UPDATE", name: "setting-a" },
    plan: { value: true, nested: { b: 2, a: 1 } },
    planVersion: 1,
    riskLevel: "LOW",
    requiredPermissions: ["config.update"],
  });
  const second = computeApprovalPlanHash({
    requestType: "CONFIG_CHANGE",
    target: { os: "windows", deviceId: "device-01" },
    action: { name: "setting-a", operation: "UPDATE" },
    plan: { nested: { a: 1, b: 2 }, value: true },
    planVersion: 1,
    riskLevel: "LOW",
    requiredPermissions: ["config.update"],
  });

  assert.equal(first, second);
});

test("rejects invalid request data and non-JSON plan values", () => {
  assert.throws(
    () => createRequest({ riskLevel: "UNKNOWN" }),
    (error) => error instanceof ApprovalDomainError && error.code === "INVALID_RISK_LEVEL",
  );
  assert.throws(
    () => createRequest({ plan: { invalid: undefined } }),
    (error) => error instanceof ApprovalDomainError && error.code === "INVALID_PLAN",
  );
});

test("rejects raw secret values inside approval plans", () => {
  assert.throws(
    () => createRequest({ plan: { apiKey: "must-not-be-stored" } }),
    (error) => error instanceof ApprovalDomainError && error.code === "SECRET_IN_PLAN",
  );
});

test("only the Master Admin can approve a pending request", () => {
  const request = createRequest();

  assert.throws(
    () => decideApproval(request, {
      approver: { id: 2, isMasterAdmin: false },
      decision: "APPROVE",
      decidedAt: "2026-11-17T10:10:00.000Z",
    }),
    (error) => error.code === "MASTER_ADMIN_REQUIRED",
  );

  assert.equal(approve(request).status, "APPROVED");
});

test("supports rejection and prevents a second decision", () => {
  const rejected = decideApproval(createRequest(), {
    approver: { id: 1, isMasterAdmin: true },
    decision: "REJECT",
    reason: "Package source is not trusted.",
    decidedAt: "2026-11-17T10:10:00.000Z",
  });

  assert.equal(rejected.status, "REJECTED");
  assert.throws(
    () => approve(rejected),
    (error) => error.code === "INVALID_APPROVAL_STATE",
  );
});

test("does not allow a decision after expiry", () => {
  assert.throws(
    () => approve(createRequest(), EXPIRY_TIME),
    (error) => error.code === "APPROVAL_EXPIRED",
  );
});

test("expires pending requests only at or after the expiry time", () => {
  const request = createRequest();

  assert.equal(expireApprovalRequest(request, "2026-11-17T10:59:59.999Z"), request);
  assert.equal(expireApprovalRequest(request, EXPIRY_TIME).status, "EXPIRED");
});

test("invalidates approval when the proposed plan changes", () => {
  const request = approve(createRequest());
  const changed = authorizeApprovedPlan(request, {
    requestType: request.requestType,
    target: request.target,
    action: request.action,
    plan: { ...request.plan, scope: "system" },
    planVersion: request.planVersion,
    riskLevel: request.riskLevel,
    requiredPermissions: request.requiredPermissions,
  }, "2026-11-17T10:20:00.000Z");

  assert.equal(changed.status, "INVALIDATED");
});

test("invalidates approval when risk classification or permissions change", () => {
  const approved = approve(createRequest());

  const changedRisk = authorizeApprovedPlan(approved, {
    requestType: approved.requestType,
    target: approved.target,
    action: approved.action,
    plan: approved.plan,
    planVersion: approved.planVersion,
    riskLevel: "CRITICAL",
    requiredPermissions: approved.requiredPermissions,
  }, "2026-11-17T10:20:00.000Z");

  const changedPermissions = authorizeApprovedPlan(approved, {
    requestType: approved.requestType,
    target: approved.target,
    action: approved.action,
    plan: approved.plan,
    planVersion: approved.planVersion,
    riskLevel: approved.riskLevel,
    requiredPermissions: ["library.install", "system.modify"],
  }, "2026-11-17T10:20:00.000Z");

  assert.equal(changedRisk.status, "INVALIDATED");
  assert.equal(changedPermissions.status, "INVALIDATED");
});

test("authorizes, starts and finishes an unchanged approved plan", () => {
  const approved = approve(createRequest());
  const authorized = authorizeApprovedPlan(approved, {
    requestType: approved.requestType,
    target: approved.target,
    action: approved.action,
    plan: approved.plan,
    planVersion: approved.planVersion,
    riskLevel: approved.riskLevel,
    requiredPermissions: approved.requiredPermissions,
  }, "2026-11-17T10:20:00.000Z");

  assert.equal(authorized.status, "EXECUTION_AUTHORIZED");

  const executing = startApprovedExecution(authorized, "2026-11-17T10:20:01.000Z");
  assert.equal(executing.status, "EXECUTING");

  const completed = finishApprovedExecution(
    executing,
    "SUCCEEDED",
    "2026-11-17T10:20:10.000Z",
  );

  assert.equal(completed.status, "SUCCEEDED");
  assert.equal(completed.execution.outcome, "SUCCEEDED");
});

test("does not start execution after the approval expiry", () => {
  const approved = approve(createRequest());
  const authorized = authorizeApprovedPlan(approved, {
    requestType: approved.requestType,
    target: approved.target,
    action: approved.action,
    plan: approved.plan,
    planVersion: approved.planVersion,
    riskLevel: approved.riskLevel,
    requiredPermissions: approved.requiredPermissions,
  }, "2026-11-17T10:59:00.000Z");

  assert.equal(authorized.status, "EXECUTION_AUTHORIZED");
  assert.throws(
    () => startApprovedExecution(authorized, EXPIRY_TIME),
    (error) => error.code === "APPROVAL_EXPIRED",
  );
});

test("prevents finishing an execution that has not started", () => {
  assert.throws(
    () => finishApprovedExecution(approve(createRequest()), "SUCCEEDED"),
    (error) => error.code === "INVALID_EXECUTION_STATE",
  );
});
