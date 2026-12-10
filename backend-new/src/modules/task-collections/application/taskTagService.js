import { validateTaskTag } from "../domain/taskTagPolicy.js";

function problem(message, code, statusCode) {
  throw Object.assign(new Error(message), { code, statusCode });
}
function positiveId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) problem(`A valid ${label} is required.`, "VALIDATION_ERROR", 400);
  return id;
}
function cleanStatus(status) { return ["ACTIVE", "ARCHIVED", "ALL"].includes(status) ? status : "ACTIVE"; }
function cleanSearch(search) { return typeof search === "string" ? search.trim().slice(0, 100) : ""; }

export function createTaskTagService({ repository } = {}) {
  const required = ["findOwnedCollection", "listTags", "createTag", "updateTag", "archiveTag"];
  if (!repository || !required.every(key => typeof repository[key] === "function")) {
    throw new TypeError("A complete task tag repository is required.");
  }

  async function assertCollection(collectionId, ownerUserId) {
    const collection = await repository.findOwnedCollection({ collectionId, ownerUserId });
    if (!collection) problem("Task collection was not found.", "NOT_FOUND", 404);
  }
  function handleConflict(error) {
    if (error?.name === "SequelizeUniqueConstraintError" || error?.original?.code === "23505") {
      problem("A tag with this name already exists in the collection.", "TASK_TAG_CONFLICT", 409);
    }
    throw error;
  }

  return Object.freeze({
    async list({ collectionId, ownerUserId, search, status } = {}) {
      const collection = positiveId(collectionId, "collection id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      return repository.listTags({ collectionId: collection, search: cleanSearch(search), status: cleanStatus(status) });
    },

    async create({ collectionId, ownerUserId, input } = {}) {
      const collection = positiveId(collectionId, "collection id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const validation = validateTaskTag(input ?? {});
      if (!validation.valid) problem(validation.message, validation.code, 400);
      try {
        return await repository.createTag({ collectionId: collection, ownerUserId: owner, values: validation.value });
      } catch (error) { handleConflict(error); }
    },

    async update({ collectionId, tagId, ownerUserId, input } = {}) {
      const collection = positiveId(collectionId, "collection id"), tag = positiveId(tagId, "tag id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const validation = validateTaskTag(input ?? {});
      if (!validation.valid) problem(validation.message, validation.code, 400);
      try {
        const updated = await repository.updateTag({ collectionId: collection, tagId: tag, values: validation.value });
        if (!updated) problem("Task tag was not found.", "NOT_FOUND", 404);
        return updated;
      } catch (error) { handleConflict(error); }
    },

    async archive({ collectionId, tagId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id"), tag = positiveId(tagId, "tag id"), owner = positiveId(ownerUserId, "user id");
      await assertCollection(collection, owner);
      const archived = await repository.archiveTag({ collectionId: collection, tagId: tag });
      if (!archived) problem("Task tag was not found.", "NOT_FOUND", 404);
      return archived;
    },
  });
}
