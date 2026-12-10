import assert from "node:assert/strict";
import test from "node:test";

import {
  approvalListQuerySchema,
  createApprovalSchema,
  decideApprovalSchema,
  parseApprovalPayload,
} from "./approvalValidators.js";

const validRequest = {
  requestType: "LIBRARY_INSTALL",
  target: { deviceId: "device-1", operatingSystem: "windows" },
  action: { operation: "INSTALL", packageId: "Git.Git" },
  plan: { version: "2.0.0", packageManager: "winget", scope: "user" },
  planVersion: 1,
  riskLevel: "MEDIUM",
  requiredPermissions: ["library.install"],
};

test("validates a well-formed approval request and applies the default expiry", () => {
  const result = parseApprovalPayload(createApprovalSchema, validRequest);

  assert.equal(result.success, true);
  assert.equal(result.data.expiresInMinutes, undefined);
});

test("rejects client-supplied requester identity and unknown request fields", () => {
  const result = parseApprovalPayload(createApprovalSchema, {
    ...validRequest,
    requestedBy: { type: "MASTER_ADMIN", id: "1" },
  });

  assert.equal(result.success, false);
});

test("rejects invalid risk levels, empty permissions and malformed plans", () => {
  for (const payload of [
    { ...validRequest, riskLevel: "UNSAFE" },
    { ...validRequest, requiredPermissions: [" "] },
    { ...validRequest, target: [] },
    { ...validRequest, planVersion: 0 },
    { ...validRequest, expiresInMinutes: 1441 },
  ]) {
    assert.equal(parseApprovalPayload(createApprovalSchema, payload).success, false);
  }
});

test("accepts only explicit approve or reject decisions", () => {
  assert.equal(
    parseApprovalPayload(decideApprovalSchema, { decision: "APPROVE" }).success,
    true,
  );
  assert.equal(
    parseApprovalPayload(decideApprovalSchema, { decision: "REJECT", reason: "Untrusted source" }).success,
    true,
  );
  assert.equal(
    parseApprovalPayload(decideApprovalSchema, { decision: "REJECT" }).success,
    false,
  );
  assert.equal(
    parseApprovalPayload(decideApprovalSchema, { decision: "REJECT", reason: "   " }).success,
    false,
  );
  assert.equal(
    parseApprovalPayload(decideApprovalSchema, { decision: "DELETE" }).success,
    false,
  );
  assert.equal(
    parseApprovalPayload(decideApprovalSchema, { decision: "APPROVE", isMasterAdmin: true }).success,
    false,
  );
});

test("validates approval list filters and pagination", () => {
  const result = parseApprovalPayload(approvalListQuerySchema, {
    status: "PENDING_APPROVAL",
    page: "2",
    limit: "50",
  });

  assert.equal(result.success, true);
  assert.deepEqual(result.data, {
    status: "PENDING_APPROVAL",
    page: 2,
    limit: 50,
  });

  assert.equal(
    parseApprovalPayload(approvalListQuerySchema, { status: "UNKNOWN" }).success,
    false,
  );
  assert.equal(
    parseApprovalPayload(approvalListQuerySchema, { limit: "101" }).success,
    false,
  );
});
