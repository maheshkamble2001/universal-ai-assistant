function fail(message, code, statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}
function safeText(value, label, max = 240) {
  if (typeof value !== "string" || !value.trim() || value.length > max) fail(`${label} is invalid.`, "RESOURCE_REQUEST_INPUT_INVALID");
  return value.trim();
}

/**
 * Turns missing-resource descriptors into existing ApprovalRequest records.
 * Secrets and user credentials are never accepted or copied into a request.
 */
export function createResourceCollectionRequestService({ approvalService } = {}) {
  if (!approvalService || typeof approvalService.submit !== "function" || typeof approvalService.list !== "function") {
    throw new TypeError("An approval service with submit and list methods is required.");
  }

  return Object.freeze({
    async submitMissing({ resourceResolution, task, ownerUserId } = {}) {
      const userId = String(ownerUserId ?? "").trim();
      if (!/^\d+$/.test(userId) || Number(userId) < 1) fail("A valid task owner is required.", "RESOURCE_REQUEST_OWNER_REQUIRED", 401);
      if (!task || task.id == null) fail("A task is required.", "RESOURCE_REQUEST_TASK_REQUIRED");
      if (!resourceResolution || !Array.isArray(resourceResolution.resourceRequests)) {
        fail("Resource resolution request descriptors are required.", "RESOURCE_REQUEST_DESCRIPTORS_REQUIRED");
      }

      const descriptors = resourceResolution.resourceRequests;
      if (descriptors.length > 40) fail("Too many resource requests were produced.", "RESOURCE_REQUEST_LIMIT_EXCEEDED");
      const actor = { userId };
      const pending = await approvalService.list({ actor, status: "PENDING_APPROVAL", page: 1, limit: 100 });
      const existing = Array.isArray(pending?.data) ? pending.data : [];
      const submitted = [];

      for (const descriptor of descriptors) {
        const capability = safeText(descriptor?.capability, "capability");
        const resourceType = safeText(descriptor?.resourceType || "OTHER", "resourceType", 40).toUpperCase();
        const target = { taskId: String(task.id), taskTitle: String(task.title || "Task").slice(0, 240) };
        const action = {
          operation: "COLLECT_RESOURCE",
          capability,
          resourceType,
          ...(descriptor.providerId ? { providerId: safeText(descriptor.providerId, "providerId", 120) } : {}),
          ...(descriptor.modelKey ? { modelKey: safeText(descriptor.modelKey, "modelKey", 180) } : {}),
        };
        const duplicate = existing.find(request =>
          request.requestType === "RESOURCE_COLLECTION"
          && String(request.target?.taskId) === target.taskId
          && request.action?.operation === action.operation
          && request.action?.capability === capability
          && request.status === "PENDING_APPROVAL");
        if (duplicate) {
          submitted.push(Object.freeze({ status: "ALREADY_REQUESTED", requestId: duplicate.requestId, capability }));
          continue;
        }

        const request = await approvalService.submit({
          requestType: "RESOURCE_COLLECTION",
          target,
          action,
          plan: {
            objective: `Collect and verify the missing resource capability: ${capability}`,
            steps: [
              "Review the resource requirement and identify a suitable provider, tool or utility.",
              "Configure the resource through the approved setup workflow.",
              "Run a connection or capability test without exposing credentials.",
              "Make the resource available to the task only after successful verification.",
            ],
            missingReason: String(descriptor.reason || "RESOURCE_NOT_AVAILABLE").slice(0, 180),
          },
          planVersion: 1,
          riskLevel: "LOW",
          requiredPermissions: ["resources.request"],
          expiresInMinutes: 1440,
        }, actor);
        submitted.push(Object.freeze({ status: "SUBMITTED", requestId: request.requestId, capability }));
      }

      return Object.freeze({
        submitted: submitted.filter(item => item.status === "SUBMITTED").length,
        alreadyRequested: submitted.filter(item => item.status === "ALREADY_REQUESTED").length,
        requests: Object.freeze(submitted),
      });
    },
  });
}
