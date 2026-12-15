function problem(message, code, statusCode = 400) { throw Object.assign(new Error(message), { code, statusCode }); }
function positiveId(value, label) { const parsed = Number(value); if (!Number.isSafeInteger(parsed) || parsed < 1) problem(`A valid ${label} is required.`, "VALIDATION_ERROR"); return parsed; }
const ROLES = new Set(["OWNER", "COLLABORATOR", "REVIEWER", "OBSERVER"]);
export function createTaskAssignmentService({ repository, userDirectory } = {}) {
  const required = ["findOwnedCollection", "findOwnedTask", "list", "create", "archive"];
  if (!repository || !required.every(key => typeof repository[key] === "function")) throw new TypeError("A complete task assignment repository is required.");
  if (!userDirectory || typeof userDirectory.findActiveById !== "function") throw new TypeError("An active-user directory is required for task assignments.");
  async function assertTask(collectionId, taskId, ownerUserId) {
    if (!await repository.findOwnedCollection({ collectionId, ownerUserId })) problem("Task collection was not found.", "NOT_FOUND", 404);
    if (!await repository.findOwnedTask({ collectionId, taskId, ownerUserId })) problem("Task was not found in this collection.", "NOT_FOUND", 404);
  }
  return Object.freeze({
    async list({ collectionId, taskId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), owner = positiveId(ownerUserId, "user id");
      await assertTask(collection, task, owner);
      return repository.list({ collectionId: collection, taskId: task });
    },
    async create({ collectionId, taskId, ownerUserId, input = {} } = {}) {
      const collection = positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), actor = positiveId(ownerUserId, "user id");
      const assignee = positiveId(input.assigneeUserId, "assignee user id");
      await assertTask(collection, task, actor);
      const targetUser = await userDirectory.findActiveById(assignee);
      if (!targetUser || !(targetUser.is_active === true || targetUser.is_active === 1 || targetUser.is_active === "1")) problem("Assignee does not exist or is inactive.", "TASK_ASSIGNEE_UNAVAILABLE", 404);
      const role = String(input.assignmentRole || "COLLABORATOR").trim().toUpperCase();
      if (!ROLES.has(role)) problem("Assignment role is not supported.", "TASK_ASSIGNMENT_ROLE_INVALID");
      await repository.create({ collectionId: collection, taskId: task, assigneeUserId: assignee, assignmentRole: role, assignedByUserId: actor });
      return repository.list({ collectionId: collection, taskId: task });
    },
    async archive({ collectionId, taskId, assignmentId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), assignment = positiveId(assignmentId, "assignment id"), actor = positiveId(ownerUserId, "user id");
      await assertTask(collection, task, actor);
      if (!await repository.archive({ collectionId: collection, taskId: task, assignmentId: assignment })) problem("Task assignment was not found.", "TASK_ASSIGNMENT_NOT_FOUND", 404);
      return repository.list({ collectionId: collection, taskId: task });
    },
  });
}
