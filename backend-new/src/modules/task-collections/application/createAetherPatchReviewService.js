import { createHash } from "node:crypto";
import { requireMasterAdmin } from "../../authorization/domain/rolePolicy.js";
import { resolveAetherImprovementExecutionAuthorization } from "./resolveAetherImprovementExecutionAuthorization.js";
const MAX_PATCH_CHARS = 200_000;
function fail(message, code, statusCode = 400) { throw Object.assign(new Error(message), { code, statusCode }); }
function safeRepositoryPath(value) {
  const normalized = String(value || "").replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized) || normalized.split("/").some(part => !part || part === "." || part === "..") || normalized.includes("\0")) fail("Patch contains an unsafe repository path.", "AETHER_PATCH_PATH_INVALID", 400);
  return normalized;
}
function stripPatchEnvelope(value) {
  let patch = String(value || "").trim();
  const fence = String.fromCharCode(96).repeat(3);
  patch = patch.replace(new RegExp("^" + fence + "(?:diff|patch|text)?\\s*", "i"), "").replace(new RegExp("\\s*" + fence + "$"), "").trim();
  return patch;
}
function inspectUnifiedPatch(rawPatch, approvedFiles) {
  const patch = stripPatchEnvelope(rawPatch);
  if (!patch || patch.length > MAX_PATCH_CHARS) fail("A non-empty patch of at most 200,000 characters is required.", "AETHER_PATCH_INVALID", 400);
  if (/^(?:GIT binary patch|Binary files )/m.test(patch) || /^(?:rename from |rename to |deleted file mode )/m.test(patch)) fail("Binary, rename and delete patches are not supported by the Aether review workflow.", "AETHER_PATCH_OPERATION_UNSUPPORTED", 400);
  const blocks = patch.split(/^diff --git /m).filter(Boolean);
  if (!blocks.length || !patch.startsWith("diff --git ")) fail("Patch must use unified Git diff format with diff --git file headers.", "AETHER_PATCH_FORMAT_INVALID", 400);
  const approved = new Set(approvedFiles.map(file => file.path));
  const files = [];
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    const oldLine = lines.find(line => line.startsWith("--- "));
    const newLine = lines.find(line => line.startsWith("+++ "));
    if (!oldLine || !newLine) fail("Every patch file must contain both --- and +++ headers.", "AETHER_PATCH_FORMAT_INVALID", 400);
    const oldRaw = oldLine.slice(4).split("\t")[0];
    const newRaw = newLine.slice(4).split("\t")[0];
    if (newRaw === "/dev/null") fail("Deleting files is not allowed in an Aether patch.", "AETHER_PATCH_OPERATION_UNSUPPORTED", 400);
    if (!newRaw.startsWith("b/") || (oldRaw !== "/dev/null" && !oldRaw.startsWith("a/"))) fail("Unified diff paths must use exact a/ and b/ prefixes.", "AETHER_PATCH_FORMAT_INVALID", 400);
    const newPath = safeRepositoryPath(newRaw.slice(2));
    const oldPath = oldRaw === "/dev/null" ? null : safeRepositoryPath(oldRaw.slice(2));
    if (oldPath && oldPath !== newPath) fail("Renames and path moves are not supported; old and new paths must match.", "AETHER_PATCH_OPERATION_UNSUPPORTED", 400);
    if (!approved.has(newPath)) fail("Patch targets a file outside the approved change scope: " + newPath, "AETHER_PATCH_OUT_OF_SCOPE", 403);
    if (!lines.some(line => line.startsWith("@@"))) fail("Each file patch must contain at least one unified diff hunk.", "AETHER_PATCH_FORMAT_INVALID", 400);
    files.push(Object.freeze({ path: newPath, operation: oldPath ? "UPDATE" : "CREATE" }));
  }
  if (new Set(files.map(file => file.path)).size !== files.length) fail("A patch may contain each approved file only once.", "AETHER_PATCH_DUPLICATE_FILE", 400);
  const patchedPaths = new Set(files.map(file => file.path));
  const missingApprovedFiles = approvedFiles.map(file => file.path).filter(path => !patchedPaths.has(path));
  if (missingApprovedFiles.length) fail("Patch omits approved affected files: " + missingApprovedFiles.join(", "), "AETHER_PATCH_INCOMPLETE_SCOPE", 409);
  return Object.freeze({ patch, files: Object.freeze(files) });
}
export function createAetherPatchReviewService({ approvalService, taskService, taskExecutionService } = {}) {
  if (!approvalService || typeof approvalService.list !== "function" || typeof approvalService.submit !== "function") throw new TypeError("Aether patch review requires approval service list and submit.");
  if (!taskService || typeof taskService.getIndependent !== "function") throw new TypeError("Aether patch review requires task service.");
  if (!taskExecutionService || typeof taskExecutionService.getHistory !== "function") throw new TypeError("Aether patch review requires task execution history service.");
  return Object.freeze({
    async review({ taskId, recommendationId, executionId } = {}, actor) {
      if (!actor || !Number.isSafeInteger(Number(actor.userId)) || Number(actor.userId) < 1) fail("Authentication is required.", "UNAUTHENTICATED", 401);
      if (!requireMasterAdmin(actor)) fail("Master Admin privileges are required.", "FORBIDDEN", 403);
      const id = Number(taskId);
      if (!Number.isSafeInteger(id) || id < 1) fail("A valid implementation task ID is required.", "VALIDATION_ERROR", 400);
      if (typeof recommendationId !== "string" || !/^ability-\d+-(failure-rate|quality-rejections|retry-rate|dependency-blocks|input-clarity)$/.test(recommendationId)) fail("A valid Aether recommendation ID is required.", "VALIDATION_ERROR", 400);
      const task = await taskService.getIndependent({ taskId: id, ownerUserId: actor.userId });
      if (!task || Number(task.id) !== id || !String(task.description || "").includes("Recommendation: " + recommendationId)) fail("The implementation task does not match the supplied recommendation.", "AETHER_PATCH_TASK_MISMATCH", 409);
      const authorization = await resolveAetherImprovementExecutionAuthorization({ approvalService, task, ownerUserId: actor.userId });
      if (authorization?.phase !== "APPROVED_IMPLEMENTATION" || !authorization.scopeManifest) fail("An approved AETHER_CHANGE_SCOPE request is required before reviewing a patch.", "AETHER_CHANGE_SCOPE_APPROVAL_REQUIRED", 409);
      const history = await taskExecutionService.getHistory({ ownerUserId: actor.userId, executionId });
      if (Number(history.task_id) !== id || String(history.status).toUpperCase() !== "SUCCEEDED") fail("Patch review requires a successful execution history record belonging to this implementation task.", "AETHER_PATCH_EXECUTION_INVALID", 409);
      const inspected = inspectUnifiedPatch(history.result_text, authorization.scopeManifest.affectedFiles);
      const patchHash = createHash("sha256").update(inspected.patch, "utf8").digest("hex");
      const existing = await approvalService.list({ actor, requestType: "AETHER_PATCH_REVIEW", page: 1, limit: 100 });
      const prior = (existing.data || []).find(item =>
        String(item.target?.id) === String(id)
        && item.target?.recommendationId === recommendationId
        && String(item.target?.executionId) === String(history.id)
        && item.plan?.patchHash === patchHash
        && ["PENDING_APPROVAL", "APPROVED"].includes(item.status)
      );
      const patchApproval = prior || await approvalService.submit({
        requestType: "AETHER_PATCH_REVIEW",
        target: {
          type: "AETHER_PATCH_REVIEW",
          id: String(id),
          title: "Aether patch review: " + recommendationId,
          recommendationId,
          executionId: String(history.id),
        },
        action: {
          type: "REVIEW_GENERATED_PATCH",
          title: "Review generated code patch",
          description: "Inspect the exact patch, verify semantic correctness, check acceptance criteria and require test evidence before manually applying any change.",
        },
        plan: {
          recommendationId,
          implementationTaskId: id,
          executionId: history.id,
          patchHash,
          patch: inspected.patch,
          files: inspected.files,
          acceptanceCriteria: authorization.scopeManifest.acceptanceCriteria || [],
          requiredTests: authorization.scopeManifest.tests || [],
          validationEvidence: {
            patchGenerationExecution: "SUCCEEDED",
            automatedTests: "NOT_EXECUTED_BY_PATCH_REVIEW",
            acceptanceCriteria: "HUMAN_REVIEW_REQUIRED",
            manualTestEvidenceRequired: true,
          },
          safety: {
            repositoryModified: false,
            commitCreated: false,
            pushPerformed: false,
            mergePerformed: false,
            deploymentPerformed: false,
            manualApplicationOnly: true,
          },
        },
        planVersion: 1,
        riskLevel: "MEDIUM",
        requiredPermissions: ["TASK_EXECUTE"],
        expiresInMinutes: 1440,
      }, actor);
      return Object.freeze({
        taskId: id, recommendationId, executionId: history.id,
        status: "READY_FOR_ADMIN_REVIEW",
        patchApprovalRequestId: patchApproval.requestId,
        patchApprovalStatus: patchApproval.status,
        patchHash,
        files: inspected.files, patch: inspected.patch,
        checks: {
          implementationApproval: "APPROVED",
          changeScopeApproval: "APPROVED",
          executionHistory: "SUCCEEDED",
          allApprovedFilesIncluded: true,
          allFilesWithinApprovedScope: true,
          binaryRenameDeleteOperations: "NOT_PRESENT",
          automatedTests: "NOT_RUN",
          semanticCorrectness: "REQUIRES_HUMAN_REVIEW",
          repositoryModified: false,
          commitCreated: false,
          pushPerformed: false,
          deploymentPerformed: false,
        },
        nextStep: "Review the AETHER_PATCH_REVIEW request in Approval Center. Verify the diff and required test evidence. Any repository application remains a separate manual Admin action.",
      });
    },
    async getFinalizationBundle({ taskId, recommendationId, executionId } = {}, actor) {
      if (!actor || !Number.isSafeInteger(Number(actor.userId)) || Number(actor.userId) < 1) fail("Authentication is required.", "UNAUTHENTICATED", 401);
      if (!requireMasterAdmin(actor)) fail("Master Admin privileges are required.", "FORBIDDEN", 403);
      const id = Number(taskId);
      if (!Number.isSafeInteger(id) || id < 1) fail("A valid implementation task ID is required.", "VALIDATION_ERROR", 400);
      if (typeof recommendationId !== "string" || !/^ability-\d+-(failure-rate|quality-rejections|retry-rate|dependency-blocks|input-clarity)$/.test(recommendationId)) fail("A valid Aether recommendation ID is required.", "VALIDATION_ERROR", 400);
      const task = await taskService.getIndependent({ taskId: id, ownerUserId: actor.userId });
      if (!task || Number(task.id) !== id || !String(task.description || "").includes("Recommendation: " + recommendationId)) fail("The implementation task does not match the supplied recommendation.", "AETHER_PATCH_TASK_MISMATCH", 409);
      const authorization = await resolveAetherImprovementExecutionAuthorization({ approvalService, task, ownerUserId: actor.userId });
      if (authorization?.phase !== "APPROVED_IMPLEMENTATION" || !authorization.scopeManifest) fail("An approved implementation and change scope are required.", "AETHER_CHANGE_SCOPE_APPROVAL_REQUIRED", 409);
      const history = await taskExecutionService.getHistory({ ownerUserId: actor.userId, executionId });
      if (Number(history.task_id) !== id || String(history.status).toUpperCase() !== "SUCCEEDED") fail("Finalization requires the successful patch-generation execution for this task.", "AETHER_PATCH_EXECUTION_INVALID", 409);
      const inspected = inspectUnifiedPatch(history.result_text, authorization.scopeManifest.affectedFiles);
      const patchHash = createHash("sha256").update(inspected.patch, "utf8").digest("hex");
      const patchResult = await approvalService.list({ actor, requestType: "AETHER_PATCH_REVIEW", page: 1, limit: 100 });
      const patchRequest = (patchResult.data || []).find(item =>
        String(item.target?.id) === String(id)
        && item.target?.recommendationId === recommendationId
        && String(item.target?.executionId) === String(history.id)
        && item.plan?.patchHash === patchHash
      );
      if (!patchRequest || patchRequest.status !== "APPROVED") fail("The exact patch must be approved before finalization.", "AETHER_PATCH_APPROVAL_REQUIRED", 409);
      const requiredTests = Array.isArray(patchRequest.plan?.requiredTests) ? patchRequest.plan.requiredTests : [];
      if (!requiredTests.length) fail("Finalization requires at least one approved test command.", "AETHER_TEST_EVIDENCE_REQUIRED", 409);
      const evidenceResult = await approvalService.list({ actor, requestType: "AETHER_TEST_EVIDENCE", page: 1, limit: 100 });
      const evidenceRequests = evidenceResult.data || [];
      const approvedEvidence = requiredTests.map(command => {
        const evidence = evidenceRequests.find(item =>
          item.status === "APPROVED"
          && String(item.target?.id) === String(id)
          && item.target?.recommendationId === recommendationId
          && String(item.target?.executionId) === String(history.id)
          && item.plan?.patchHash === patchHash
          && item.plan?.command === command
          && item.plan?.outcome === "PASS"
        );
        if (!evidence) fail("Finalization is blocked until PASS evidence is approved for: " + command, "AETHER_TEST_EVIDENCE_REQUIRED", 409);
        return Object.freeze({
          requestId: evidence.requestId,
          command,
          outcome: evidence.plan.outcome,
          evidenceSummary: evidence.plan.evidenceSummary,
          evidenceType: evidence.plan.evidenceType,
          independentlyVerified: evidence.plan.independentlyVerified === true,
          submittedAt: evidence.plan.submittedAt,
        });
      });
      const manifest = authorization.scopeManifest;
      return Object.freeze({
        status: "READY_FOR_MANUAL_APPLICATION",
        taskId: id,
        recommendationId,
        executionId: history.id,
        patchApprovalRequestId: patchRequest.requestId,
        patchHash,
        patch: inspected.patch,
        files: inspected.files,
        acceptanceCriteria: manifest.acceptanceCriteria || [],
        requiredTests,
        approvedTestEvidence: approvedEvidence,
        implementationSteps: manifest.implementationSteps || [],
        rollbackSteps: manifest.rollbackSteps || [],
        postChangeVerification: manifest.postChangeVerification || [],
        manualApplicationChecklist: [
          "Confirm the target repository and branch before applying this exact patch hash.",
          "Review every changed file and compare it with the approved change scope.",
          "Preserve a recoverable backup or branch before manual application.",
          "Apply the patch manually; do not include unrelated changes.",
          "Run every listed test command in the target repository and retain actual terminal/CI output.",
          "Check every approved acceptance criterion and post-change verification item.",
          "If any check fails, do not deploy; use the approved rollback steps and submit a new patch review if code changes are needed.",
          "Record the actual applied commit or change reference in the Admin's normal change-management process.",
        ],
        safety: {
          repositoryModified: false,
          patchApplied: false,
          commitCreated: false,
          pushPerformed: false,
          mergePerformed: false,
          deploymentPerformed: false,
          manualApplicationOnly: true,
        },
        evidenceLimitations: "Approval evidence is Admin-reported and not independently verified. This bundle does not prove that tests were run against the target repository or that the patch was applied.",
      });
    },
    async recordApplicationResult({ taskId, recommendationId, executionId, patchHash, targetBranch, changeReference, appliedAt, testResults, acceptanceResults, verificationResults, notes } = {}, actor) {
      if (!actor || !Number.isSafeInteger(Number(actor.userId)) || Number(actor.userId) < 1) fail("Authentication is required.", "UNAUTHENTICATED", 401);
      if (!requireMasterAdmin(actor)) fail("Master Admin privileges are required.", "FORBIDDEN", 403);
      const id = Number(taskId);
      if (!Number.isSafeInteger(id) || id < 1) fail("A valid implementation task ID is required.", "VALIDATION_ERROR", 400);
      if (typeof recommendationId !== "string" || !/^ability-\d+-(failure-rate|quality-rejections|retry-rate|dependency-blocks|input-clarity)$/.test(recommendationId)) fail("A valid Aether recommendation ID is required.", "VALIDATION_ERROR", 400);
      if (typeof patchHash !== "string" || !/^[a-f0-9]{64}$/.test(patchHash)) fail("A valid SHA-256 patch hash is required.", "VALIDATION_ERROR", 400);
      const bounded = (value, label, max = 1000) => {
        if (typeof value !== "string" || !value.trim() || value.trim().length > max) fail(label + " is required and must be at most " + max + " characters.", "VALIDATION_ERROR", 400);
        return value.trim();
      };
      const branch = bounded(targetBranch, "Target branch", 200);
      const reference = bounded(changeReference, "Applied commit or change reference", 300);
      const timestamp = bounded(appliedAt, "Application timestamp", 50);
      if (!Number.isFinite(Date.parse(timestamp)) || !/^\d{4}-\d{2}-\d{2}T/.test(timestamp)) fail("appliedAt must be an ISO-8601 timestamp.", "VALIDATION_ERROR", 400);
      if (notes !== undefined && (typeof notes !== "string" || notes.length > 4000)) fail("notes must be at most 4,000 characters.", "VALIDATION_ERROR", 400);
      const task = await taskService.getIndependent({ taskId: id, ownerUserId: actor.userId });
      if (!task || Number(task.id) !== id || !String(task.description || "").includes("Recommendation: " + recommendationId)) fail("The implementation task does not match the supplied recommendation.", "AETHER_PATCH_TASK_MISMATCH", 409);
      const bundle = await api.getFinalizationBundle({ taskId: id, recommendationId, executionId }, actor);
      if (bundle.patchHash !== patchHash) fail("The supplied patch hash does not match the approved finalization bundle.", "AETHER_PATCH_HASH_MISMATCH", 409);
      const normalizeResults = (items, expected, label) => {
        if (!Array.isArray(items) || items.length !== expected.length) fail(label + " must contain exactly one result for every approved item.", "AETHER_APPLICATION_EVIDENCE_INCOMPLETE", 400);
        const seen = new Set();
        return expected.map(item => {
          const result = items.find(entry => entry && entry.item === item);
          if (!result || seen.has(item) || !["PASS", "FAIL"].includes(result.outcome)) fail(label + " must match each approved item exactly once with PASS or FAIL.", "AETHER_APPLICATION_EVIDENCE_INVALID", 400);
          seen.add(item);
          return Object.freeze({ item, outcome: result.outcome, summary: bounded(result.summary, label + " summary", 2000) });
        });
      };
      const normalizedTests = normalizeResults(testResults, bundle.requiredTests, "testResults");
      const normalizedAcceptance = normalizeResults(acceptanceResults, bundle.acceptanceCriteria, "acceptanceResults");
      const normalizedVerification = normalizeResults(verificationResults, bundle.postChangeVerification, "verificationResults");
      const allPass = [...normalizedTests, ...normalizedAcceptance, ...normalizedVerification].every(item => item.outcome === "PASS");
      const request = await approvalService.submit({
        requestType: "AETHER_APPLICATION_RECORD",
        target: {
          type: "AETHER_APPLICATION_RECORD",
          id: String(id),
          title: "Aether applied change review: " + recommendationId,
          recommendationId,
          executionId: String(bundle.executionId),
        },
        action: {
          type: "REVIEW_MANUAL_APPLICATION",
          title: "Review manually applied Aether patch",
          description: "Review the Admin-reported applied change reference, exact patch hash, test outcomes, acceptance criteria and post-change verification. The system did not apply the patch or independently run these checks.",
        },
        plan: {
          implementationTaskId: id,
          recommendationId,
          executionId: bundle.executionId,
          patchApprovalRequestId: bundle.patchApprovalRequestId,
          patchHash,
          targetBranch: branch,
          changeReference: reference,
          appliedAt: new Date(timestamp).toISOString(),
          applicationStatus: allPass ? "ALL_CHECKS_REPORTED_PASS" : "CHECKS_REPORTED_FAILED",
          applicationEvidenceType: "ADMIN_SELF_REPORTED",
          independentlyVerified: false,
          repositoryMutationByAether: false,
          testResults: normalizedTests,
          acceptanceResults: normalizedAcceptance,
          verificationResults: normalizedVerification,
          notes: String(notes || "").trim(),
          submittedAt: new Date().toISOString(),
        },
        planVersion: 1,
        riskLevel: allPass ? "MEDIUM" : "HIGH",
        requiredPermissions: ["TASK_EXECUTE"],
        expiresInMinutes: 1440,
      }, actor);
      return Object.freeze({
        requestId: request.requestId,
        status: request.status,
        applicationStatus: allPass ? "ALL_CHECKS_REPORTED_PASS" : "CHECKS_REPORTED_FAILED",
        independentlyVerified: false,
        message: "The Admin-reported application record was submitted for separate review. No patch was applied and no tests were executed by this service.",
      });
    },
    async recordTestEvidence({ taskId, recommendationId, executionId, patchHash, command, outcome, evidenceSummary } = {}, actor) {
      if (!actor || !Number.isSafeInteger(Number(actor.userId)) || Number(actor.userId) < 1) fail("Authentication is required.", "UNAUTHENTICATED", 401);
      if (!requireMasterAdmin(actor)) fail("Master Admin privileges are required.", "FORBIDDEN", 403);
      const id = Number(taskId);
      if (!Number.isSafeInteger(id) || id < 1) fail("A valid implementation task ID is required.", "VALIDATION_ERROR", 400);
      if (typeof recommendationId !== "string" || !/^ability-\d+-(failure-rate|quality-rejections|retry-rate|dependency-blocks|input-clarity)$/.test(recommendationId)) fail("A valid Aether recommendation ID is required.", "VALIDATION_ERROR", 400);
      if (typeof patchHash !== "string" || !/^[a-f0-9]{64}$/.test(patchHash)) fail("A valid SHA-256 patch hash is required.", "VALIDATION_ERROR", 400);
      if (!["PASS", "FAIL"].includes(outcome)) fail("Test outcome must be PASS or FAIL.", "VALIDATION_ERROR", 400);
      if (typeof command !== "string" || !command.trim() || command.length > 500) fail("A test command of at most 500 characters is required.", "VALIDATION_ERROR", 400);
      if (typeof evidenceSummary !== "string" || !evidenceSummary.trim() || evidenceSummary.length > 4000) fail("A concise test evidence summary of at most 4,000 characters is required.", "VALIDATION_ERROR", 400);
      const task = await taskService.getIndependent({ taskId: id, ownerUserId: actor.userId });
      if (!task || Number(task.id) !== id || !String(task.description || "").includes("Recommendation: " + recommendationId)) fail("The implementation task does not match the supplied recommendation.", "AETHER_PATCH_TASK_MISMATCH", 409);
      const authorization = await resolveAetherImprovementExecutionAuthorization({ approvalService, task, ownerUserId: actor.userId });
      if (authorization?.phase !== "APPROVED_IMPLEMENTATION" || !authorization.scopeManifest) fail("An approved change scope is required.", "AETHER_CHANGE_SCOPE_APPROVAL_REQUIRED", 409);
      const approvedTests = authorization.scopeManifest.tests || [];
      if (!approvedTests.includes(command.trim())) fail("The command must exactly match a test command in the approved scope.", "AETHER_TEST_COMMAND_OUT_OF_SCOPE", 403);
      const history = await taskExecutionService.getHistory({ ownerUserId: actor.userId, executionId });
      if (Number(history.task_id) !== id || String(history.status).toUpperCase() !== "SUCCEEDED") fail("Test evidence must reference the successful patch-generation execution.", "AETHER_PATCH_EXECUTION_INVALID", 409);
      const patch = inspectUnifiedPatch(history.result_text, authorization.scopeManifest.affectedFiles);
      const actualHash = createHash("sha256").update(patch.patch, "utf8").digest("hex");
      if (actualHash !== patchHash) fail("The supplied patch hash does not match the approved-scope execution artifact.", "AETHER_PATCH_HASH_MISMATCH", 409);
      const patchRequests = await approvalService.list({ actor, requestType: "AETHER_PATCH_REVIEW", page: 1, limit: 100 });
      const patchRequest = (patchRequests.data || []).find(item =>
        String(item.target?.id) === String(id)
        && item.target?.recommendationId === recommendationId
        && String(item.target?.executionId) === String(history.id)
        && item.plan?.patchHash === actualHash
        && ["PENDING_APPROVAL", "APPROVED"].includes(item.status)
      );
      if (!patchRequest) fail("A matching AETHER_PATCH_REVIEW request must exist before submitting test evidence.", "AETHER_PATCH_REVIEW_REQUIRED", 409);
      const existing = await approvalService.list({ actor, requestType: "AETHER_TEST_EVIDENCE", page: 1, limit: 100 });
      const prior = (existing.data || []).find(item =>
        String(item.target?.id) === String(id)
        && item.target?.recommendationId === recommendationId
        && String(item.target?.executionId) === String(history.id)
        && item.plan?.patchHash === actualHash
        && item.plan?.command === command.trim()
      );
      if (prior) fail("Test evidence for this command and patch hash has already been submitted.", "AETHER_TEST_EVIDENCE_DUPLICATE", 409);
      const request = await approvalService.submit({
        requestType: "AETHER_TEST_EVIDENCE",
        target: {
          type: "AETHER_TEST_EVIDENCE",
          id: String(id),
          title: "Aether test evidence: " + recommendationId,
          recommendationId,
          executionId: String(history.id),
        },
        action: {
          type: "REVIEW_TEST_EVIDENCE",
          title: "Review Admin-submitted test evidence",
          description: "Review the manually reported test outcome and evidence summary. The system has not executed or independently verified this command.",
        },
        plan: {
          implementationTaskId: id,
          recommendationId,
          executionId: history.id,
          patchHash: actualHash,
          command: command.trim(),
          outcome,
          evidenceSummary: evidenceSummary.trim(),
          evidenceType: "ADMIN_SELF_REPORTED",
          independentlyVerified: false,
          submittedAt: new Date().toISOString(),
          patchApprovalRequestId: patchRequest.requestId,
        },
        planVersion: 1,
        riskLevel: outcome === "PASS" ? "MEDIUM" : "HIGH",
        requiredPermissions: ["TASK_EXECUTE"],
        expiresInMinutes: 1440,
      }, actor);
      return Object.freeze({
        requestId: request.requestId,
        status: request.status,
        outcome,
        evidenceType: "ADMIN_SELF_REPORTED",
        independentlyVerified: false,
        message: "Test evidence was submitted for separate Admin review. This service did not execute the command.",
      });
    },
  });
}
