import { validateTaskTaxonomyItem } from "../domain/taskTaxonomyPolicy.js";

function problem(message, code, statusCode) { throw Object.assign(new Error(message), { code, statusCode }); }
function positiveId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) problem(`A valid ${label} is required.`, "VALIDATION_ERROR", 400);
  return id;
}

export function createTaskTaxonomyService({ repository } = {}) {
  if (!repository) throw new TypeError("A task taxonomy repository is required.");
  const required = ["findOwnedCollection", "ensureBuiltInCategories", "listCategories", "createCategory", "updateCategory", "archiveCategory", "findActiveCategory", "listTaskTypes", "createTaskType", "updateTaskType", "archiveTaskType"];
  if (!required.every(key => typeof repository[key] === "function")) throw new TypeError("Task taxonomy repository is incomplete.");

  async function assertCollection(collectionId, ownerUserId) {
    const collection = await repository.findOwnedCollection({ collectionId, ownerUserId });
    if (!collection) problem("Task collection was not found.", "NOT_FOUND", 404);
  }
  async function assertCategory(collectionId, categoryId) {
    const category = await repository.findActiveCategory({ collectionId, categoryId });
    if (!category) problem("Task category was not found.", "NOT_FOUND", 404);
  }
  function cleanStatus(status) { return ["ACTIVE", "ARCHIVED", "ALL"].includes(status) ? status : "ACTIVE"; }
  function cleanSearch(search) { return typeof search === "string" ? search.trim().slice(0, 100) : ""; }

  return Object.freeze({
    async listCategories({ collectionId, ownerUserId, search, status } = {}) {
      const collection = positiveId(collectionId, "collection id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      await repository.ensureBuiltInCategories({ collectionId: collection });
      return repository.listCategories({ collectionId: collection, search: cleanSearch(search), status: cleanStatus(status) });
    },
    async createCategory({ collectionId, ownerUserId, input } = {}) {
      const collection = positiveId(collectionId, "collection id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const validation = validateTaskTaxonomyItem(input);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      return repository.createCategory({ collectionId: collection, values: validation.value });
    },
    async updateCategory({ collectionId, categoryId, ownerUserId, input } = {}) {
      const collection = positiveId(collectionId, "collection id"), category = positiveId(categoryId, "category id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const validation = validateTaskTaxonomyItem(input);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      const updated = await repository.updateCategory({ collectionId: collection, categoryId: category, values: validation.value });
      if (!updated) problem("Custom category was not found.", "NOT_FOUND", 404);
      return updated;
    },
    async archiveCategory({ collectionId, categoryId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id"), category = positiveId(categoryId, "category id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const archived = await repository.archiveCategory({ collectionId: collection, categoryId: category });
      if (!archived) problem("Custom category was not found.", "NOT_FOUND", 404);
      return archived;
    },
    async listTaskTypes({ collectionId, categoryId, ownerUserId, search, status } = {}) {
      const collection = positiveId(collectionId, "collection id"), category = positiveId(categoryId, "category id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      await assertCategory(collection, category);
      return repository.listTaskTypes({ collectionId: collection, categoryId: category, search: cleanSearch(search), status: cleanStatus(status) });
    },
    async createTaskType({ collectionId, categoryId, ownerUserId, input } = {}) {
      const collection = positiveId(collectionId, "collection id"), category = positiveId(categoryId, "category id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      await assertCategory(collection, category);
      const validation = validateTaskTaxonomyItem(input);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      return repository.createTaskType({ collectionId: collection, categoryId: category, values: validation.value });
    },
    async updateTaskType({ collectionId, categoryId, taskTypeId, ownerUserId, input } = {}) {
      const collection = positiveId(collectionId, "collection id"), category = positiveId(categoryId, "category id"), type = positiveId(taskTypeId, "task type id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      await assertCategory(collection, category);
      const validation = validateTaskTaxonomyItem(input);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      const updated = await repository.updateTaskType({ collectionId: collection, categoryId: category, taskTypeId: type, values: validation.value });
      if (!updated) problem("Custom task type was not found.", "NOT_FOUND", 404);
      return updated;
    },
    async archiveTaskType({ collectionId, categoryId, taskTypeId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id"), category = positiveId(categoryId, "category id"), type = positiveId(taskTypeId, "task type id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      await assertCategory(collection, category);
      const archived = await repository.archiveTaskType({ collectionId: collection, categoryId: category, taskTypeId: type });
      if (!archived) problem("Custom task type was not found.", "NOT_FOUND", 404);
      return archived;
    },
  });
}
