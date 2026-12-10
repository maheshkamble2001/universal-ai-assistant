import { validateTask } from "../domain/taskPolicy.js";

function problem(message, code, statusCode) { throw Object.assign(new Error(message), { code, statusCode }); }
function id(value, label) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) problem(`A valid ${label} is required.`, "VALIDATION_ERROR", 400);
  return parsed;
}
const STATUSES = new Set(["TODO", "IN_PROGRESS", "BLOCKED", "DONE", "CANCELLED"]);
const PRIORITIES = new Set(["LOW", "NORMAL", "HIGH", "URGENT"]);

export function createTaskService({ repository } = {}) {
  const required = ["findOwnedCollection", "findActiveCategory", "findActiveTaskType", "findActiveTags", "listOwned", "findOwnedById", "create", "updateOwned", "archiveOwned"];
  if (!repository || !required.every(key => typeof repository[key] === "function")) throw new TypeError("A complete task repository is required.");

  async function assertCollection(collectionId, ownerUserId) {
    if (!await repository.findOwnedCollection({ collectionId, ownerUserId })) problem("Task collection was not found.", "NOT_FOUND", 404);
  }
  async function assertTaxonomy(collectionId, values) {
    if (values.categoryId !== undefined && !await repository.findActiveCategory({ collectionId, categoryId: values.categoryId })) problem("Task category was not found in this collection.", "TASK_CATEGORY_NOT_FOUND", 404);
    if (values.taskTypeId !== undefined && values.taskTypeId !== null) {
      const categoryId = values.categoryId;
      if (!categoryId || !await repository.findActiveTaskType({ collectionId, categoryId, taskTypeId: values.taskTypeId })) problem("Task type was not found in the selected category.", "TASK_TYPE_NOT_FOUND", 404);
    }
  }
  function filters({ page, limit, search, status, priority, categoryId, tagIds }) {
    const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
    const safeStatus = status === undefined ? "ALL" : status;
    const safePriority = priority === undefined ? "ALL" : priority;
    if (!["ALL", ...STATUSES].includes(safeStatus)) problem("Task status filter is invalid.", "TASK_STATUS_INVALID", 400);
    if (!["ALL", ...PRIORITIES].includes(safePriority)) problem("Task priority filter is invalid.", "TASK_PRIORITY_INVALID", 400);
    const safeCategoryId = categoryId ? id(categoryId, "category id") : null;
    const rawTagIds = Array.isArray(tagIds) ? tagIds : (typeof tagIds === "string" && tagIds.trim() ? tagIds.split(",") : []);
    if (rawTagIds.length > 20) problem("A maximum of 20 tag filters is allowed.", "TASK_TAG_FILTER_LIMIT", 400);
    const safeTagIds = [...new Set(rawTagIds.map(value => id(value, "tag id")))];
    return { page: safePage, limit: safeLimit, search: typeof search === "string" ? search.trim().slice(0, 100) : "", status: safeStatus, priority: safePriority, categoryId: safeCategoryId, tagIds: safeTagIds };
  }

  return Object.freeze({
    async list({ collectionId, ownerUserId, ...query } = {}) {
      const collection = id(collectionId, "collection id"), owner = id(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const filter = filters(query);
      if (filter.categoryId && !await repository.findActiveCategory({ collectionId: collection, categoryId: filter.categoryId })) problem("Task category was not found.", "TASK_CATEGORY_NOT_FOUND", 404);
      if (filter.tagIds.length) {
        const activeTagIds = await repository.findActiveTags({ collectionId: collection, tagIds: filter.tagIds });
        if (activeTagIds.length !== filter.tagIds.length) problem("One or more tags were not found in this collection.", "TASK_TAG_NOT_FOUND", 404);
      }
      const result = await repository.listOwned({ collectionId: collection, ownerUserId: owner, limit: filter.limit, offset: (filter.page - 1) * filter.limit, search: filter.search, status: filter.status, priority: filter.priority, categoryId: filter.categoryId, tagIds: filter.tagIds });
      return { ...result, pagination: { page: filter.page, limit: filter.limit, totalRecords: result.count, totalPages: Math.ceil(result.count / filter.limit) } };
    },
    async get({ collectionId, taskId, ownerUserId } = {}) {
      const collection = id(collectionId, "collection id"), task = id(taskId, "task id"), owner = id(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const result = await repository.findOwnedById({ collectionId: collection, taskId: task, ownerUserId: owner });
      if (!result) problem("Task was not found.", "NOT_FOUND", 404);
      return result;
    },
    async create({ collectionId, ownerUserId, input } = {}) {
      const collection = id(collectionId, "collection id"), owner = id(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const validation = validateTask(input);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      await assertTaxonomy(collection, validation.value);
      return repository.create({ collectionId: collection, ownerUserId: owner, createdByUserId: owner, values: validation.value });
    },
    async update({ collectionId, taskId, ownerUserId, input } = {}) {
      const collection = id(collectionId, "collection id"), task = id(taskId, "task id"), owner = id(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const current = await repository.findOwnedById({ collectionId: collection, taskId: task, ownerUserId: owner });
      if (!current) problem("Task was not found.", "NOT_FOUND", 404);
      const normalized = {
        title: current.title, description: current.description, categoryId: current.category_id,
        taskTypeId: current.task_type_id, status: current.status, priority: current.priority,
        source: current.source, dueAt: current.due_at,
        ...(input && typeof input === "object" ? input : {}),
      };
      const validation = validateTask(normalized);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      await assertTaxonomy(collection, validation.value);
      const updated = await repository.updateOwned({ collectionId: collection, taskId: task, ownerUserId: owner, values: validation.value });
      if (!updated) problem("Task was not found.", "NOT_FOUND", 404);
      return updated;
    },
    async archive({ collectionId, taskId, ownerUserId } = {}) {
      const collection = id(collectionId, "collection id"), task = id(taskId, "task id"), owner = id(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const archived = await repository.archiveOwned({ collectionId: collection, taskId: task, ownerUserId: owner });
      if (!archived) problem("Task was not found.", "NOT_FOUND", 404);
      return archived;
    },
  });
}
