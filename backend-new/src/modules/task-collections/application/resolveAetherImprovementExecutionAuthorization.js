function problem(message, code, statusCode = 409) {
  throw Object.assign(new Error(message), { code, statusCode });
}

async function findApproval(approvalService, actor, requestType, predicate) {
  const first = await approvalService.list({ actor, requestType, page: 1, limit: 100 });
  let match = (first.data || []).find(predicate) || null;
  const totalPages = Math.max(1, Number(first.pagination?.totalPages) || 1);
  for (let page = 2; !match && page <= totalPages; page += 1) {
    const next = await approvalService.list({ actor, requestType, page, limit: 100 });
    match = (next.data || []).find(predicate) || null;
  }
  return match;
}

export async function resolveAetherImprovementExecutionAuthorization({ approvalService, task, ownerUserId } = {}) {
  const recommendationMatch = String(task?.description || "").match(/Recommendation:\\s*(ability-\\d+-(?:failure-rate|quality-rejections|retry-rate|dependency-blocks|input-clarity))/i);
  if (!recommendationMatch) return null;
  if (!approvalService || typeof approvalService.list !== "function") {
    problem("Aether improvement execution requires Admin approval records. Approval service is unavailable.", "AETHER_IMPLEMENTATION_APPROVAL_REQUIRED");
  }
  const actor = { userId: Number(ownerUserId) };
  const matchesTask = item =>
    String(item.target?.id) === String(task.id)
    && item.target?.recommendationId === recommendationMatch[1];
  const implementationApproval = await findApproval(approvalService, actor, "AETHER_IMPLEMENTATION", matchesTask);
  if (!implementationApproval || implementationApproval.status !== "APPROVED") {
    problem("This Aether improvement task cannot execute until Master Admin approves its implementation task.", "AETHER_IMPLEMENTATION_APPROVAL_REQUIRED");
  }
  const changeScopeApproval = await findApproval(approvalService, actor, "AETHER_CHANGE_SCOPE", matchesTask);
  if (!changeScopeApproval) {
    return Object.freeze({
      recommendationId: recommendationMatch[1],
      implementationApproval,
      changeScopeApproval: null,
      scopeManifest: null,
      phase: "SCOPE_DISCOVERY",
    });
  }
  if (changeScopeApproval.status !== "APPROVED") {
    problem("Aether implementation is blocked until the separate AETHER_CHANGE_SCOPE request is approved. Current scope status: " + changeScopeApproval.status + ".", "AETHER_CHANGE_SCOPE_APPROVAL_REQUIRED");
  }
  const scopeManifest = changeScopeApproval.plan?.scopeManifest || null;
  if (!scopeManifest || !Array.isArray(scopeManifest.affectedFiles) || !Array.isArray(scopeManifest.resources)) {
    problem("The approved AETHER_CHANGE_SCOPE request has no valid scope manifest. Ask Admin to review and resubmit the scope.", "AETHER_CHANGE_SCOPE_INVALID");
  }
  return Object.freeze({
    recommendationId: recommendationMatch[1],
    implementationApproval,
    changeScopeApproval,
    scopeManifest,
    phase: "APPROVED_IMPLEMENTATION",
  });
}
