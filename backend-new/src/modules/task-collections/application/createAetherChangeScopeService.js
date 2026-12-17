import { createAetherResourceConfigurationFingerprint } from "./createAetherResourceConfigurationFingerprint.js";
import { requireMasterAdmin } from "../../authorization/domain/rolePolicy.js";

function fail(message, code, statusCode) {
  throw Object.assign(new Error(message), { code, statusCode });
}

function nonEmpty(value, label, max = 2000) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    fail(`${label} must be a non-empty string of at most ${max} characters.`, "AETHER_SCOPE_INVALID", 400);
  }
  return value.trim();
}

function stringList(value, label, { min = 1, max = 30, itemMax = 2000 } = {}) {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    fail(`${label} must contain between ${min} and ${max} entries.`, "AETHER_SCOPE_INVALID", 400);
  }
  return value.map((item, index) => nonEmpty(item, `${label}[${index}]`, itemMax));
}

function validateScope(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("A structured change-scope manifest is required.", "AETHER_SCOPE_INVALID", 400);
  }
  if (input.scopeReady !== true) fail("Only a complete scope manifest with scopeReady=true can be submitted for Admin approval.", "AETHER_SCOPE_INCOMPLETE", 400);
  if (!Array.isArray(input.affectedFiles) || input.affectedFiles.length < 1 || input.affectedFiles.length > 30) {
    fail("affectedFiles must contain between 1 and 30 evidence-backed file entries.", "AETHER_SCOPE_INVALID", 400);
  }
  const affectedFiles = input.affectedFiles.map((file, index) => {
    if (!file || typeof file !== "object" || Array.isArray(file)) fail(`affectedFiles[${index}] must be an object.`, "AETHER_SCOPE_INVALID", 400);
    const path = nonEmpty(file.path, `affectedFiles[${index}].path`, 300).replace(/\\/g, "/");
    if (path.startsWith("/") || /^[A-Za-z]:/.test(path) || path.split("/").some(part => part === ".." || part === ".")) {
      fail(`affectedFiles[${index}].path must be a safe repository-relative path.`, "AETHER_SCOPE_INVALID", 400);
    }
    return Object.freeze({
      path,
      reason: nonEmpty(file.reason, `affectedFiles[${index}].reason`),
      evidence: nonEmpty(file.evidence, `affectedFiles[${index}].evidence`),
    });
  });
  const resourcesInput = input.resources ?? [];
  if (!Array.isArray(resourcesInput) || resourcesInput.length > 30) fail("resources must be an array with at most 30 entries.", "AETHER_SCOPE_INVALID", 400);
  const resources = resourcesInput.map((resource, index) => {
    if (!resource || typeof resource !== "object" || Array.isArray(resource)) fail(`resources[${index}] must be an object.`, "AETHER_SCOPE_INVALID", 400);
    const assignmentId = Number(resource.assignmentId);
    if (!Number.isSafeInteger(assignmentId) || assignmentId < 1) fail(`resources[${index}].assignmentId must be a positive integer.`, "AETHER_SCOPE_INVALID", 400);
    const operation = nonEmpty(resource.operation, `resources[${index}].operation`, 100).toUpperCase();
    if (!/^[A-Z][A-Z0-9_]{1,99}$/.test(operation)) fail(`resources[${index}].operation is invalid.`, "AETHER_SCOPE_INVALID", 400);
    const access = resource.access ?? "READ";
    if (!["READ", "WRITE"].includes(access)) fail(`resources[${index}].access must be READ or WRITE.`, "AETHER_SCOPE_INVALID", 400);
    return Object.freeze({
      assignmentId,
      operation,
      access,
      purpose: nonEmpty(resource.purpose, `resources[${index}].purpose`),
    });
  });
  const keys = new Set();
  for (const resource of resources) {
    const key = `${resource.assignmentId}:${resource.operation}`;
    if (keys.has(key)) fail("Duplicate resource assignment and operation entries are not allowed.", "AETHER_SCOPE_INVALID", 400);
    keys.add(key);
  }
  const schemaImpact = nonEmpty(input.schemaImpact, "schemaImpact", 2000);
  const scopeManifest = Object.freeze({
    scopeReady: true,
    affectedFiles: Object.freeze(affectedFiles),
    affectedModules: Object.freeze(stringList(input.affectedModules, "affectedModules", { min: 1, max: 30, itemMax: 300 })),
    currentBehavior: nonEmpty(input.currentBehavior, "currentBehavior", 4000),
    proposedBehavior: nonEmpty(input.proposedBehavior, "proposedBehavior", 4000),
    tests: Object.freeze(stringList(input.tests, "tests", { min: 1, max: 30 })),
    resources: Object.freeze(resources),
    schemaImpact,
    risks: Object.freeze(stringList(input.risks, "risks", { min: 1, max: 30 })),
    implementationSteps: Object.freeze(stringList(input.implementationSteps, "implementationSteps", { min: 1, max: 30 })),
    acceptanceCriteria: Object.freeze(stringList(input.acceptanceCriteria, "acceptanceCriteria", { min: 1, max: 30 })),
    rollbackSteps: Object.freeze(stringList(input.rollbackSteps, "rollbackSteps", { min: 1, max: 20 })),
    postChangeVerification: Object.freeze(stringList(input.postChangeVerification, "postChangeVerification", { min: 1, max: 20 })),
  });
  return scopeManifest;
}

async function findAll(approvalService, actor, requestType) {
  const records = [];
  const first = await approvalService.list({ actor, requestType, page: 1, limit: 100 });
  records.push(...(first.data || []));
  const pages = Math.min(20, Math.max(1, Number(first.pagination?.totalPages) || 1));
  for (let page = 2; page <= pages; page += 1) {
    const next = await approvalService.list({ actor, requestType, page, limit: 100 });
    records.push(...(next.data || []));
  }
  return records;
}

export function createAetherChangeScopeService({ approvalService, taskService, taskResourceAssignmentService = null } = {}) {
  if (!approvalService || typeof approvalService.submit !== "function" || typeof approvalService.list !== "function") {
    throw new TypeError("Aether change-scope service requires the approval service.");
  }
  if (!taskService || typeof taskService.getIndependent !== "function") {
    throw new TypeError("Aether change-scope service requires the task service.");
  }
  return Object.freeze({
    async submit({ taskId, recommendationId, scope } = {}, actor) {
      if (!actor || !Number.isSafeInteger(Number(actor.userId)) || Number(actor.userId) < 1) {
        fail("Authentication is required.", "UNAUTHENTICATED", 401);
      }
      if (!requireMasterAdmin(actor)) fail("Master Admin privileges are required.", "FORBIDDEN", 403);
      const id = Number(taskId);
      if (!Number.isSafeInteger(id) || id < 1) fail("A valid implementation task ID is required.", "VALIDATION_ERROR", 400);
      if (typeof recommendationId !== "string" || !/^ability-\d+-(failure-rate|quality-rejections|retry-rate|dependency-blocks|input-clarity)$/.test(recommendationId)) {
        fail("A valid Aether recommendation ID is required.", "VALIDATION_ERROR", 400);
      }
      const task = await taskService.getIndependent({ taskId: id, ownerUserId: actor.userId });
      if (!task || !String(task.description || "").includes(`Recommendation: ${recommendationId}`)) {
        fail("The implementation task does not match the supplied recommendation.", "AETHER_SCOPE_TASK_MISMATCH", 409);
      }
      const implementations = await findAll(approvalService, actor, "AETHER_IMPLEMENTATION");
      const implementationApproval = implementations.find(item =>
        String(item.target?.id) === String(id)
        && item.target?.recommendationId === recommendationId
        && item.status === "APPROVED"
      );
      if (!implementationApproval) fail("The implementation task must have an approved AETHER_IMPLEMENTATION request before submitting its scope.", "AETHER_IMPLEMENTATION_APPROVAL_REQUIRED", 409);
      const existingScopes = await findAll(approvalService, actor, "AETHER_CHANGE_SCOPE");
      const existing = existingScopes.find(item => String(item.target?.id) === String(id) && item.target?.recommendationId === recommendationId);
      if (existing && ["PENDING_APPROVAL", "APPROVED", "EXECUTION_AUTHORIZED", "EXECUTING", "SUCCEEDED"].includes(existing.status)) {
        fail("A change-scope request is already active or approved for this implementation task. Review its current status instead of creating a duplicate.", "AETHER_SCOPE_ALREADY_SUBMITTED", 409);
      }
      let scopeManifest = validateScope(scope);
      if (scopeManifest.resources.length) {
        if (!taskResourceAssignmentService || typeof taskResourceAssignmentService.list !== "function") {
          fail("Task resource assignments cannot be verified; no resource operation can be included in the approved scope.", "AETHER_SCOPE_RESOURCES_UNAVAILABLE", 503);
        }
        const assigned = await taskResourceAssignmentService.list({ ownerUserId: actor.userId, taskId: id });
        const boundResources = scopeManifest.resources.map(resource => {
          const assignment = (assigned || []).find(item => Number(item.id) === resource.assignmentId);
          if (!assignment) fail(`Resource assignment ${resource.assignmentId} is not attached to this task.`, "AETHER_SCOPE_RESOURCE_NOT_ASSIGNED", 409);
          const execution = assignment.configuration_json?.execution || assignment.configurationJson?.execution || {};
          const operation = String(execution.operation || "").trim().toUpperCase();
          if (execution.enabled !== true || operation !== resource.operation) {
            fail(`Resource assignment ${resource.assignmentId} is not enabled with the exact operation ${resource.operation}.`, "AETHER_SCOPE_RESOURCE_CONFIGURATION_MISMATCH", 409);
          }
          const readOnly = /^(GET|LIST|READ|SEARCH|FETCH|INSPECT|STATUS|SHOW|DESCRIBE|VIEW)_/.test(operation);
          if ((resource.access === "READ" && !readOnly) || (resource.access === "WRITE" && readOnly)) {
            fail(`Resource assignment ${resource.assignmentId} access type does not match its operation.`, "AETHER_SCOPE_RESOURCE_ACCESS_MISMATCH", 400);
          }
          if (resource.access === "WRITE") {
            const input = execution.input && typeof execution.input === "object" ? execution.input : {};
            const targetPath = String(input.path || input.filePath || input.repositoryPath || "").split(String.fromCharCode(92)).join("/").replace(/^\//, "");
            if (!targetPath || !scopeManifest.affectedFiles.some(file => file.path === targetPath)) {
              fail(`Write resource assignment ${resource.assignmentId} must target an exact approved affected file.`, "AETHER_SCOPE_WRITE_PATH_MISMATCH", 400);
            }
          }
          return Object.freeze({ ...resource, configurationFingerprint: createAetherResourceConfigurationFingerprint(assignment) });
        });
        scopeManifest = Object.freeze({ ...scopeManifest, resources: Object.freeze(boundResources) });
      }
      return approvalService.submit({
        requestType: "AETHER_CHANGE_SCOPE",
        target: {
          type: "AETHER_CHANGE_SCOPE",
          id: String(id),
          title: `Change scope: ${task.title || recommendationId}`,
          recommendationId,
        },
        action: {
          type: "AUTHORIZE_SCOPED_IMPLEMENTATION",
          title: "Approve exact implementation scope",
          description: "Review the exact file paths, implementation steps, resource operations, risks, tests and rollback plan.",
        },
        plan: {
          recommendationId,
          implementationTaskId: id,
          sourceImplementationApprovalId: implementationApproval.requestId,
          supersedesScopeApprovalId: existing?.requestId || null,
          scopeManifest,
          executionPolicy: {
            onlyListedFilesAndSteps: true,
            onlyListedResourceAssignmentsAndOperations: true,
            writeOperationsRequireThisApproval: true,
            deploymentAuthority: "MANUAL_ADMIN_ONLY",
          },
        },
        planVersion: Number(existing?.planVersion || 0) + 1,
        riskLevel: implementationApproval.riskLevel || "MEDIUM",
        requiredPermissions: ["TASK_EXECUTE"],
        expiresInMinutes: 1440,
      }, actor);
    },
  });
}
