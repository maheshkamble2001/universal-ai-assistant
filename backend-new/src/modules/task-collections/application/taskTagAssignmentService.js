function problem(message, code, statusCode) {
  throw Object.assign(new Error(message), { code, statusCode });
}
function positiveId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) problem(`A valid ${label} is required.`, "VALIDATION_ERROR", 400);
  return id;
}

export function createTaskTagAssignmentService({ repository } = {}) {
  const required = ["findOwnedCollection", "findOwnedTask", "findActiveTag", "listTaskTags", "assign", "unassign"];
  if (!repository || !required.every(key => typeof repository[key] === "function")) throw new TypeError("A complete task tag assignment repository is required.");

  async function assertTask({ collectionId, ownerUserId, taskId }) {
    const collection = await repository.findOwnedCollection({ collectionId, ownerUserId });
    if (!collection) problem("Task collection was not found.", "NOT_FOUND", 404);
    const task = await repository.findOwnedTask({ collectionId, ownerUserId, taskId });
    if (!task) problem("Task was not found in this collection.", "NOT_FOUND", 404);
  }

  return Object.freeze({
    async list({ collectionId, taskId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id");
      const task = positiveId(taskId, "task id");
      const owner = positiveId(ownerUserId, "user id");
      await assertTask({ collectionId: collection, taskId: task, ownerUserId: owner });
      return repository.listTaskTags({ collectionId: collection, taskId: task });
    },
    async assign({ collectionId, taskId, tagId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id");
      const task = positiveId(taskId, "task id");
      const tag = positiveId(tagId, "tag id");
      const owner = positiveId(ownerUserId, "user id");
      await assertTask({ collectionId: collection, taskId: task, ownerUserId: owner });
      const activeTag = await repository.findActiveTag({ collectionId: collection, tagId: tag });
      if (!activeTag) problem("Active tag was not found in this collection.", "TASK_TAG_NOT_FOUND", 404);
      await repository.assign({ collectionId: collection, taskId: task, tagId: tag, assignedByUserId: owner });
      return repository.listTaskTags({ collectionId: collection, taskId: task });
    },
    async unassign({ collectionId, taskId, tagId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id");
      const task = positiveId(taskId, "task id");
      const tag = positiveId(tagId, "tag id");
      const owner = positiveId(ownerUserId, "user id");
      await assertTask({ collectionId: collection, taskId: task, ownerUserId: owner });
      const activeTag = await repository.findActiveTag({ collectionId: collection, tagId: tag });
      if (!activeTag) problem("Active tag was not found in this collection.", "TASK_TAG_NOT_FOUND", 404);
      await repository.unassign({ collectionId: collection, taskId: task, tagId: tag });
      return repository.listTaskTags({ collectionId: collection, taskId: task });
    },
  });
}
