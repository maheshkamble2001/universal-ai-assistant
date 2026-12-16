import { validateTask } from "../domain/taskPolicy.js";
import { CLASSIFICATION_TYPES } from "../../../database/models/registerClassificationModels.js";

function problem(message, code, statusCode) { throw Object.assign(new Error(message), { code, statusCode }); }
function id(value, label) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) problem(`A valid ${label} is required.`, "VALIDATION_ERROR", 400);
  return parsed;
}
const STATUSES = new Set(["TODO", "IN_PROGRESS", "BLOCKED", "DONE", "CANCELLED"]);
const PRIORITIES = new Set(["LOW", "NORMAL", "HIGH", "URGENT"]);
const SOURCES = new Set(["MANUAL", "AI", "IMPORT", "INTEGRATION"]);
const CLASSIFICATION_KEYS = new Set(CLASSIFICATION_TYPES.map(item => item.key));

export function createTaskService({ repository } = {}) {
  const required = ["findOwnedCollection", "findActiveCategory", "findActiveTaskType", "findActiveTags", "listOwned", "findOwnedById", "create", "updateOwned", "archiveOwned"];
  if (!repository || !required.every(key => typeof repository[key] === "function")) throw new TypeError("A complete task repository is required.");

  async function assertCollection(collectionId, ownerUserId) {
    if (!await repository.findOwnedCollection({ collectionId, ownerUserId })) problem("Task collection was not found.", "NOT_FOUND", 404);
  }
  async function assertParentTask(collectionId, ownerUserId, parentTaskId, currentTaskId = null) {
    if (parentTaskId == null) return;
    let cursor = Number(parentTaskId);
    const visited = new Set();
    for (let depth = 0; cursor && depth < 1000; depth += 1) {
      if (currentTaskId != null && cursor === Number(currentTaskId)) problem("A task cannot be its own ancestor.", "TASK_PARENT_CYCLE", 409);
      if (visited.has(cursor)) problem("Existing task hierarchy contains a cycle.", "TASK_PARENT_CYCLE", 409);
      visited.add(cursor);
      const parent = await repository.findOwnedById({ ...(collectionId ? { collectionId } : {}), taskId: cursor, ownerUserId });
      if (!parent) problem("Parent task must be active and belong to the same collection.", "TASK_PARENT_NOT_FOUND", 404);
      cursor = parent.parent_task_id == null ? null : Number(parent.parent_task_id);
    }
    if (cursor) problem("Task hierarchy exceeds the supported depth.", "TASK_PARENT_DEPTH_EXCEEDED", 400);
  }
  async function assertTaxonomy(collectionId, values) {
    if (values.categoryId !== undefined && !await repository.findActiveCategory({ collectionId, categoryId: values.categoryId })) problem("Task category was not found in this collection.", "TASK_CATEGORY_NOT_FOUND", 404);
    if (values.taskTypeId !== undefined && values.taskTypeId !== null) {
      const categoryId = values.categoryId;
      if (!categoryId || !await repository.findActiveTaskType({ collectionId, categoryId, taskTypeId: values.taskTypeId })) problem("Task type was not found in the selected category.", "TASK_TYPE_NOT_FOUND", 404);
    }
  }
  function filters({ page, limit, search, status, priority, source, dueDateFrom, dueDateTo, categoryId, tagIds, collectionId, collectionScope, dependencyFilter, domainKey, parentTaskId, classificationType, classificationId }) {
    const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
    const safeStatus = status === undefined ? "ALL" : status;
    const safePriority = priority === undefined ? "ALL" : priority;
    if (!["ALL", ...STATUSES].includes(safeStatus)) problem("Task status filter is invalid.", "TASK_STATUS_INVALID", 400);
    if (!["ALL", ...PRIORITIES].includes(safePriority)) problem("Task priority filter is invalid.", "TASK_PRIORITY_INVALID", 400);
    const safeSource = source === undefined ? "ALL" : String(source).trim().toUpperCase();
    if (!["ALL", ...SOURCES].includes(safeSource)) problem("Task source filter is invalid.", "TASK_SOURCE_INVALID", 400);
    const safeDueDateFrom = dueDateFrom ? new Date(dueDateFrom) : null;
    const safeDueDateTo = dueDateTo ? new Date(dueDateTo) : null;
    if ((safeDueDateFrom && !Number.isFinite(safeDueDateFrom.getTime())) || (safeDueDateTo && !Number.isFinite(safeDueDateTo.getTime()))) problem("Task due-date filter is invalid.", "TASK_DUE_DATE_FILTER_INVALID", 400);
    if (safeDueDateFrom && safeDueDateTo && safeDueDateFrom > safeDueDateTo) problem("Due-date start must be before due-date end.", "TASK_DUE_DATE_RANGE_INVALID", 400);
    const safeCategoryId = categoryId ? id(categoryId, "category id") : null;
    const safeCollectionId = collectionId ? id(collectionId, "collection id") : null;
    const safeCollectionScope = collectionScope === undefined ? "ALL" : String(collectionScope).trim().toUpperCase();
    if (!["ALL", "INDEPENDENT", "LINKED"].includes(safeCollectionScope)) problem("Task collection scope filter is invalid.", "TASK_COLLECTION_SCOPE_INVALID", 400);
    const safeDependencyFilter = dependencyFilter === undefined ? "ALL" : String(dependencyFilter).trim().toUpperCase();
    if (!["ALL", "HAS", "NONE"].includes(safeDependencyFilter)) problem("Task dependency filter is invalid.", "TASK_DEPENDENCY_FILTER_INVALID", 400);
    if (safeCollectionScope === "INDEPENDENT" && safeCollectionId) problem("A collection cannot be selected with the independent-task filter.", "TASK_COLLECTION_SCOPE_CONFLICT", 400);
    const safeDomainKey = domainKey ? String(domainKey).trim().toLowerCase() : null;
    if (safeDomainKey && !["personal", "professional", "it"].includes(safeDomainKey)) problem("Task domain filter is invalid.", "TASK_DOMAIN_INVALID", 400);
    const safeParentTaskId = ["ROOT", "CHILDREN"].includes(parentTaskId) ? parentTaskId : (parentTaskId ? id(parentTaskId, "parent task id") : null);
    const safeClassificationType = classificationType ? String(classificationType).trim().toLowerCase() : null;
    const safeClassificationId = classificationId ? id(classificationId, "classification id") : null;
    if ((safeClassificationType && !safeClassificationId) || (!safeClassificationType && safeClassificationId)) problem("Both classification type and classification id are required.", "TASK_CLASSIFICATION_FILTER_INVALID", 400);
    if (safeClassificationType && !CLASSIFICATION_KEYS.has(safeClassificationType)) problem("Classification type filter is invalid.", "TASK_CLASSIFICATION_FILTER_INVALID", 400);
    const rawTagIds = Array.isArray(tagIds) ? tagIds : (typeof tagIds === "string" && tagIds.trim() ? tagIds.split(",") : []);
    if (rawTagIds.length > 20) problem("A maximum of 20 tag filters is allowed.", "TASK_TAG_FILTER_LIMIT", 400);
    const safeTagIds = [...new Set(rawTagIds.map(value => id(value, "tag id")))];
    return { page: safePage, limit: safeLimit, collectionId: safeCollectionId, collectionScope: safeCollectionScope, dependencyFilter: safeDependencyFilter, domainKey: safeDomainKey, parentTaskId: safeParentTaskId, classificationType: safeClassificationType, classificationId: safeClassificationId, source: safeSource, dueDateFrom: safeDueDateFrom?.toISOString() || null, dueDateTo: safeDueDateTo?.toISOString() || null, search: typeof search === "string" ? search.trim().slice(0, 100) : "", status: safeStatus, priority: safePriority, categoryId: safeCategoryId, tagIds: safeTagIds };
  }

  return Object.freeze({
    async listAll({ ownerUserId, ...query } = {}) {
      const owner = id(ownerUserId, "user id"), filter = filters(query);
      if (filter.tagIds.length) {
        if (!filter.collectionId) problem("Select a collection before filtering by its tags.", "TASK_TAG_FILTER_REQUIRES_COLLECTION", 400);
        const activeTagIds = await repository.findActiveTags({ collectionId: filter.collectionId, tagIds: filter.tagIds });
        if (activeTagIds.length !== filter.tagIds.length) problem("One or more selected task tags are not active in this collection.", "TASK_TAG_NOT_FOUND", 404);
      }
      const result = await repository.listOwned({ ownerUserId: owner, limit: filter.limit, offset: (filter.page - 1) * filter.limit, search: filter.search, status: filter.status, priority: filter.priority, source: filter.source, dueDateFrom: filter.dueDateFrom, dueDateTo: filter.dueDateTo, categoryId: filter.categoryId, tagIds: filter.tagIds, domainKey: filter.domainKey, ...(filter.collectionId ? { collectionId: filter.collectionId } : {}), collectionScope: filter.collectionScope, dependencyFilter: filter.dependencyFilter, parentTaskId: filter.parentTaskId, classificationType: filter.classificationType, classificationId: filter.classificationId });
      return { ...result, pagination: { page: filter.page, limit: filter.limit, totalRecords: result.count, totalPages: Math.ceil(result.count / filter.limit) } };
    },
    async getIndependent({ taskId, ownerUserId } = {}) {
      const task = id(taskId, "task id"), owner = id(ownerUserId, "user id");
      const result = await repository.findOwnedById({ taskId: task, ownerUserId: owner });
      if (!result) problem("Task was not found.", "NOT_FOUND", 404);
      return result;
    },
    async createIndependent({ ownerUserId, input } = {}) {
      const owner = id(ownerUserId, "user id"), validation = validateTask(input);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      if (validation.value.categoryId != null || validation.value.taskTypeId != null) problem("Independent tasks cannot have a category or task type until a collection is linked.", "TASK_RELATION_REQUIRES_COLLECTION", 400);
      await assertParentTask(null, owner, validation.value.parentTaskId);
      return repository.create({ collectionId: null, ownerUserId: owner, createdByUserId: owner, values: validation.value });
    },
    async updateIndependent({ taskId, ownerUserId, input } = {}) {
      const task = id(taskId, "task id"), owner = id(ownerUserId, "user id");
      const current = await repository.findOwnedById({ taskId: task, ownerUserId: owner });
      if (!current) problem("Task was not found.", "NOT_FOUND", 404);
      const normalized = { title: current.title, description: current.description, categoryId: current.category_id, domainKey: current.domain_key ?? null, taskTypeId: current.task_type_id, parentTaskId: current.parent_task_id ?? null, status: current.status, priority: current.priority, source: current.source, dueAt: current.due_at, ...(input && typeof input === "object" ? input : {}) };
      const validation = validateTask(normalized);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      if (validation.value.categoryId != null || validation.value.taskTypeId != null) problem("Link a collection before assigning a category or task type.", "TASK_RELATION_REQUIRES_COLLECTION", 400);
      await assertParentTask(null, owner, validation.value.parentTaskId, task);
      const updated = await repository.updateOwned({ taskId: task, ownerUserId: owner, values: validation.value });
      if (!updated) problem("Task was not found.", "NOT_FOUND", 404);
      return updated;
    },
    async archiveIndependent({ taskId, ownerUserId } = {}) {
      const task = id(taskId, "task id"), owner = id(ownerUserId, "user id");
      const archived = await repository.archiveOwned({ taskId: task, ownerUserId: owner });
      if (!archived) problem("Task was not found.", "NOT_FOUND", 404);
      if (archived.blockedByRunningExecution) problem("This task has an AI execution in progress. Wait for it to finish before archiving the task.", "TASK_EXECUTION_ALREADY_RUNNING", 409);
      if (archived.blockedByActiveQueue) problem("This task is currently running in the Execution Queue. Pause or complete it before archiving.", "TASK_QUEUE_ACTIVE", 409);
      return archived;
    },
    async permanentlyDeleteIndependent({ taskId, ownerUserId } = {}) {
      const task = id(taskId, "task id"), owner = id(ownerUserId, "user id");
      if (typeof repository.hardDeleteOwned !== "function") problem("Permanent task deletion is not available.", "TASK_DELETE_UNAVAILABLE", 501);
      const deleted = await repository.hardDeleteOwned({ taskId: task, ownerUserId: owner });
      if (!deleted) problem("Task was not found.", "NOT_FOUND", 404);
      if (deleted.blockedByChildren) problem("This task has child tasks. Move or delete its child tasks before permanently deleting it.", "TASK_HAS_CHILDREN", 409);
      if (deleted.blockedByHistory) problem("This task has execution, activity or audit history. Archive it instead so its history remains available.", "TASK_HAS_HISTORY", 409);
      return { id: task, deleted: true };
    },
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
      await assertParentTask(collection, owner, validation.value.parentTaskId);
      return repository.create({ collectionId: collection, ownerUserId: owner, createdByUserId: owner, values: validation.value });
    },
    async update({ collectionId, taskId, ownerUserId, input } = {}) {
      const collection = id(collectionId, "collection id"), task = id(taskId, "task id"), owner = id(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const current = await repository.findOwnedById({ collectionId: collection, taskId: task, ownerUserId: owner });
      if (!current) problem("Task was not found.", "NOT_FOUND", 404);
      const normalized = {
        title: current.title, description: current.description, categoryId: current.category_id,
        taskTypeId: current.task_type_id, parentTaskId: current.parent_task_id ?? null, status: current.status, priority: current.priority,
        source: current.source, dueAt: current.due_at,
        ...(input && typeof input === "object" ? input : {}),
      };
      const validation = validateTask(normalized);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      await assertTaxonomy(collection, validation.value);
      await assertParentTask(collection, owner, validation.value.parentTaskId, task);
      const updated = await repository.updateOwned({ collectionId: collection, taskId: task, ownerUserId: owner, values: validation.value });
      if (!updated) problem("Task was not found.", "NOT_FOUND", 404);
      return updated;
    },
    async archive({ collectionId, taskId, ownerUserId } = {}) {
      const collection = id(collectionId, "collection id"), task = id(taskId, "task id"), owner = id(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const archived = await repository.archiveOwned({ collectionId: collection, taskId: task, ownerUserId: owner });
      if (!archived) problem("Task was not found.", "NOT_FOUND", 404);
      if (archived.blockedByRunningExecution) problem("This task has an AI execution in progress. Wait for it to finish before archiving the task.", "TASK_EXECUTION_ALREADY_RUNNING", 409);
      if (archived.blockedByActiveQueue) problem("This task is currently running in the Execution Queue. Pause or complete it before archiving.", "TASK_QUEUE_ACTIVE", 409);
      return archived;
    },
  });
}
