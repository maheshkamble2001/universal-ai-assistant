function fail(message, code, statusCode=400) { throw Object.assign(new Error(message), { code, statusCode }); }

export function createTaskExecutionQueueService({ taskService, taskExecutionService, activityLogService } = {}) {
  if (!taskService || !taskExecutionService || !activityLogService) throw new TypeError("Task service, execution readiness and activity log service are required.");
  async function loadTask(taskId, ownerUserId) {
    const id = Number(taskId);
    if (!Number.isSafeInteger(id) || id < 1) fail("A valid task id is required.", "VALIDATION_ERROR");
    const task = await taskService.getIndependent({ taskId: id, ownerUserId }).catch(async error => {
      if (error?.code !== "NOT_FOUND") throw error;
      return null;
    });
    if (task) return task;
    // Collection-linked tasks are resolved through the owner's task list to preserve the same owner scope.
    const first = await taskService.listAll({ ownerUserId, page: 1, limit: 100, status: "ALL" });
    const rows = [...(first.rows || [])];
    const totalPages = Math.max(1, Number(first.pagination?.totalPages) || 1);
    for (let page = 2; page <= totalPages; page += 1) {
      const next = await taskService.listAll({ ownerUserId, page, limit: 100, status: "ALL" });
      rows.push(...(next.rows || []));
    }
    const linked = rows.find(item => Number(item.id) === id);
    if (!linked) fail("Task was not found.", "NOT_FOUND", 404);
    return linked;
  }
  async function updateStatus(task, ownerUserId, status) {
    const input = { status };
    return task.collection_id
      ? taskService.update({ collectionId: task.collection_id, taskId: task.id, ownerUserId, input })
      : taskService.updateIndependent({ taskId: task.id, ownerUserId, input });
  }
  async function record(task, ownerUserId, eventType, note) {
    return activityLogService.create({ taskId: task.id, collectionId: task.collection_id ?? null, ownerUserId, input: { eventType, note } });
  }
  function queueStatus(task, latestEvent, latestExecutionStatus) {
    const status = String(task.status || "").toUpperCase();
    const event = String(latestEvent || "").toUpperCase();
    if (status === "DONE" || event === "COMPLETED") return "COMPLETED";
    if (String(latestExecutionStatus || "").toUpperCase() === "FAILED") return "FAILED";
    if (status === "CANCELLED") return "CANCELLED";
    if (status === "BLOCKED") return "BLOCKED";
    if (status === "IN_PROGRESS" && event === "PAUSED") return "PAUSED";
    if (status === "IN_PROGRESS" || event === "STARTED" || event === "RESUMED") return "RUNNING";
    return "QUEUED";
  }
  return Object.freeze({
    async list({ ownerUserId, collectionId = null, status = "ALL", page = 1, limit = 50 } = {}) {
      const owner = Number(ownerUserId);
      if (!Number.isSafeInteger(owner) || owner < 1) fail("A valid owner user id is required.", "VALIDATION_ERROR");
      const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
      const requestedStatus = String(status || "ALL").toUpperCase();
      const allowed = new Set(["ALL", "QUEUED", "RUNNING", "PAUSED", "BLOCKED", "FAILED", "COMPLETED", "CANCELLED"]);
      if (!allowed.has(requestedStatus)) fail("Unsupported execution queue status.", "VALIDATION_ERROR");
      const firstPage = await taskService.listAll({ ownerUserId: owner, ...(collectionId ? { collectionId } : {}), page: 1, limit: 100, status: "ALL" });
      const tasks = [...(firstPage.rows || [])];
      const totalPages = Math.max(1, Number(firstPage.pagination?.totalPages) || 1);
      for (let currentPage = 2; currentPage <= totalPages; currentPage += 1) {
        const nextPage = await taskService.listAll({ ownerUserId: owner, ...(collectionId ? { collectionId } : {}), page: currentPage, limit: 100, status: "ALL" });
        tasks.push(...(nextPage.rows || []));
      }
      const decorated = await Promise.all(tasks.map(async task => {
        const [activities, executions] = await Promise.all([
          activityLogService.list({ taskId: task.id, collectionId: task.collection_id ?? null, ownerUserId: owner, limit: 1 }),
          taskExecutionService.listHistory({ ownerUserId: owner, taskId: task.id, page: 1, limit: 1 }),
        ]);
        const latestEvent = activities[0]?.event_type || null;
        const latestExecution = executions.rows?.[0] || null;
        return { ...task, queue_status: queueStatus(task, latestEvent, latestExecution?.status), latest_queue_event: latestEvent, latest_execution_id: latestExecution?.id || null, latest_execution_status: latestExecution?.status || null };
      }));
      const filtered = requestedStatus === "ALL" ? decorated : decorated.filter(task => task.queue_status === requestedStatus);
      const start = (safePage - 1) * safeLimit;
      const rows = filtered.slice(start, start + safeLimit);
      const counts = decorated.reduce((acc, task) => { acc[task.queue_status] = (acc[task.queue_status] || 0) + 1; return acc; }, { QUEUED: 0, RUNNING: 0, PAUSED: 0, BLOCKED: 0, FAILED: 0, COMPLETED: 0, CANCELLED: 0 });
      return { rows, counts, pagination: { page: safePage, limit: safeLimit, totalRecords: filtered.length, totalPages: Math.ceil(filtered.length / safeLimit) } };
    },
    async act({ taskId, ownerUserId, action, note = "" } = {}) {
      const task = await loadTask(taskId, ownerUserId);
      const command = String(action || "").trim().toUpperCase();
      const status = String(task.status || "").toUpperCase();
      const activities = await activityLogService.list({ taskId: task.id, collectionId: task.collection_id ?? null, ownerUserId, limit: 100 });
      const latest = activities[0]?.event_type ? String(activities[0].event_type).toUpperCase() : null;
      if (command === "START") {
        if (status !== "TODO") fail("Only a TODO task can be started. Use Resume for a paused task.", "TASK_QUEUE_INVALID_TRANSITION", 409);
        const readiness = await taskExecutionService.getReadiness({ taskId: task.id, ownerUserId });
        if (!readiness.eligible) fail("Task is not ready. Complete its blocking prerequisites first.", "TASK_EXECUTION_BLOCKED", 409);
        await updateStatus(task, ownerUserId, "IN_PROGRESS");
        await record(task, ownerUserId, "STARTED", note || "Task started from Execution Queue.");
      } else if (command === "PAUSE") {
        if (status !== "IN_PROGRESS" || !["STARTED", "RESUMED"].includes(latest)) fail("Only a running task can be paused.", "TASK_QUEUE_INVALID_TRANSITION", 409);
        await record(task, ownerUserId, "PAUSED", note || "Task paused from Execution Queue.");
      } else if (command === "RESUME") {
        if (status !== "IN_PROGRESS" || latest !== "PAUSED") fail("Only a paused task can be resumed.", "TASK_QUEUE_INVALID_TRANSITION", 409);
        const readiness = await taskExecutionService.getReadiness({ taskId: task.id, ownerUserId });
        if (!readiness.eligible) fail("Task is not ready to resume because a blocking prerequisite is incomplete.", "TASK_EXECUTION_BLOCKED", 409);
        await record(task, ownerUserId, "RESUMED", note || "Task resumed from Execution Queue.");
      } else if (command === "COMPLETE") {
        if (status !== "IN_PROGRESS" || !["STARTED", "RESUMED"].includes(latest)) fail("Only a running task can be completed. Resume it first if it is paused.", "TASK_QUEUE_INVALID_TRANSITION", 409);
        const latestExecutionPage = await taskExecutionService.listHistory({ ownerUserId, taskId: task.id, page: 1, limit: 1 });
        const latestExecution = latestExecutionPage.rows?.[0] || null;
        if (!latestExecution || String(latestExecution.status || "").toUpperCase() !== "SUCCEEDED") {
          fail("Review and accept a successful AI execution result before completing this task.", "TASK_COMPLETION_REQUIRES_AI_REVIEW", 409);
        }
        const snapshot = latestExecution.input_snapshot && typeof latestExecution.input_snapshot === "object" ? latestExecution.input_snapshot : {};
        const resourceSummary = snapshot.resourceExecutionSummary || {};
        const failedResources = Number(resourceSummary.failed) || 0;
        const rejectedResources = Number(resourceSummary.rejected) || 0;
        const skippedResources = Number(resourceSummary.skipped) || 0;
        if (failedResources > 0 || rejectedResources > 0 || skippedResources > 0) {
          fail("This execution has failed, rejected or skipped resources. Resolve or review those resource outcomes before completing the task.", "TASK_COMPLETION_RESOURCES_INCOMPLETE", 409);
        }
        await updateStatus(task, ownerUserId, "DONE");
        await record(task, ownerUserId, "COMPLETED", note || "User reviewed and accepted the latest successful AI execution.");
      } else {
        fail("Action must be START, PAUSE, RESUME or COMPLETE.", "TASK_QUEUE_ACTION_INVALID");
      }
      return { task: await loadTask(task.id, ownerUserId), action: command, activity: (await activityLogService.list({ taskId: task.id, collectionId: task.collection_id ?? null, ownerUserId, limit: 1 }))[0] || null };
    },
  });
}
