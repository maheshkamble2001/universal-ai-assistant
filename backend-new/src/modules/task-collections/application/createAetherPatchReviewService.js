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
  });
}
