import { validateTaskCollection } from "../domain/taskCollectionPolicy.js";

function problem(message, code, statusCode) {
  throw Object.assign(new Error(message), { code, statusCode });
}

export function createTaskCollectionService({ repository, activityService = null } = {}) {
  if (!repository || !["listOwned", "findOwnedById", "create", "updateOwned", "archiveOwned"].every(key => typeof repository[key] === "function")) {
    throw new TypeError("A task collection repository is required.");
  }

  return Object.freeze({
    async list({ ownerUserId, page = 1, limit = 20, search = "", status = "ACTIVE" } = {}) {
      const ownerId = Number(ownerUserId);
      if (!Number.isSafeInteger(ownerId) || ownerId < 1) problem("Authentication is required.", "AUTH_REQUIRED", 401);
      const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
      const cleanSearch = typeof search === "string" ? search.trim().slice(0, 100) : "";
      const safeStatus = ["ACTIVE", "ARCHIVED", "ALL"].includes(status) ? status : "ACTIVE";
      return repository.listOwned({ ownerUserId: ownerId, limit: safeLimit, offset: (safePage - 1) * safeLimit, search: cleanSearch, status: safeStatus });
    },

    async get({ id, ownerUserId } = {}) {
      const ownerId = Number(ownerUserId), collectionId = Number(id);
      if (!Number.isSafeInteger(ownerId) || ownerId < 1) problem("Authentication is required.", "AUTH_REQUIRED", 401);
      if (!Number.isSafeInteger(collectionId) || collectionId < 1) problem("A valid collection id is required.", "VALIDATION_ERROR", 400);
      const collection = await repository.findOwnedById({ id: collectionId, ownerUserId: ownerId });
      if (!collection) problem("Task collection was not found.", "NOT_FOUND", 404);
      return collection;
    },

    async create({ input, ownerUserId } = {}) {
      const ownerId = Number(ownerUserId);
      if (!Number.isSafeInteger(ownerId) || ownerId < 1) problem("Authentication is required.", "AUTH_REQUIRED", 401);
      const validation = validateTaskCollection(input);
      if (!validation.valid) problem(validation.message, validation.code, 400);
      if (validation.value.primaryManagementType) {
        if (typeof repository.findVisibleClassification !== "function") problem("Management validation is unavailable.", "COLLECTION_MANAGEMENT_VALIDATION_UNAVAILABLE", 503);
        const record = await repository.findVisibleClassification({ classificationType: validation.value.primaryManagementType, classificationId: validation.value.primaryManagementRecordId, ownerUserId: ownerId });
        if (!record) problem("Selected primary Management record is not active or accessible.", "COLLECTION_MANAGEMENT_RECORD_NOT_FOUND", 404);
        let attrs = record.attributes_json || {};
        if (typeof attrs === "string") { try { attrs = JSON.parse(attrs); } catch { attrs = {}; } }
        if (attrs.domainKey !== validation.value.domainKey) problem("Selected Management record does not belong to the selected domain.", "COLLECTION_MANAGEMENT_DOMAIN_MISMATCH", 409);
      }
      try {
        const created = await repository.create({ values: validation.value, ownerUserId: ownerId });
        if (activityService?.record) await activityService.record({ actorUserId: ownerId, actorType: "USER", module: "HUMAN_ACTIVITY", action: "task_collection.created", entityType: "task_collection", entityId: created?.id ?? created?.collection_id ?? null, outcome: "SUCCESS", details: { name: validation.value.name || validation.value.title || null } });
        return created;
      } catch (error) {
        if (error?.name === "SequelizeUniqueConstraintError" || error?.original?.code === "23505") {
          problem("A collection with conflicting data already exists. Please retry.", "COLLECTION_CONFLICT", 409);
        }
        throw error;
      }
    },

    async update({ id, input, ownerUserId } = {}) {
      const ownerId = Number(ownerUserId), collectionId = Number(id);
      if (!Number.isSafeInteger(ownerId) || ownerId < 1) problem("Authentication is required.", "AUTH_REQUIRED", 401);
      if (!Number.isSafeInteger(collectionId) || collectionId < 1) problem("A valid collection id is required.", "VALIDATION_ERROR", 400);
      const current = await repository.findOwnedById({ id: collectionId, ownerUserId: ownerId });
      if (!current) problem("Task collection was not found.", "NOT_FOUND", 404);
      const validation = validateTaskCollection({ ...current, ...input });
      if (!validation.valid) problem(validation.message, validation.code, 400);
      if (validation.value.primaryManagementType) {
        if (typeof repository.findVisibleClassification !== "function") problem("Management validation is unavailable.", "COLLECTION_MANAGEMENT_VALIDATION_UNAVAILABLE", 503);
        const record = await repository.findVisibleClassification({ classificationType: validation.value.primaryManagementType, classificationId: validation.value.primaryManagementRecordId, ownerUserId: ownerId });
        if (!record) problem("Selected primary Management record is not active or accessible.", "COLLECTION_MANAGEMENT_RECORD_NOT_FOUND", 404);
        let attrs = record.attributes_json || {};
        if (typeof attrs === "string") { try { attrs = JSON.parse(attrs); } catch { attrs = {}; } }
        if (attrs.domainKey !== validation.value.domainKey) problem("Selected Management record does not belong to the selected domain.", "COLLECTION_MANAGEMENT_DOMAIN_MISMATCH", 409);
      }
      try {
        const updated = await repository.updateOwned({ id: collectionId, ownerUserId: ownerId, values: validation.value });
        if (!updated) problem("Task collection was not found.", "NOT_FOUND", 404);
        if (activityService?.record) await activityService.record({ actorUserId: ownerId, actorType: "USER", module: "HUMAN_ACTIVITY", action: "task_collection.updated", entityType: "task_collection", entityId: collectionId, outcome: "SUCCESS", details: { updatedFields: Object.keys(input || {}).slice(0, 40) } });
        return updated;
      } catch (error) {
        if (error?.name === "SequelizeUniqueConstraintError" || error?.original?.code === "23505") {
          problem("A collection with conflicting data already exists.", "COLLECTION_CONFLICT", 409);
        }
        throw error;
      }
    },

    async archive({ id, ownerUserId } = {}) {
      const ownerId = Number(ownerUserId), collectionId = Number(id);
      if (!Number.isSafeInteger(ownerId) || ownerId < 1) problem("Authentication is required.", "AUTH_REQUIRED", 401);
      if (!Number.isSafeInteger(collectionId) || collectionId < 1) problem("A valid collection id is required.", "VALIDATION_ERROR", 400);
      const archived = await repository.archiveOwned({ id: collectionId, ownerUserId: ownerId });
      if (!archived) problem("Task collection was not found.", "NOT_FOUND", 404);
      if (activityService?.record) await activityService.record({ actorUserId: ownerId, actorType: "USER", module: "HUMAN_ACTIVITY", action: "task_collection.archived", entityType: "task_collection", entityId: collectionId, outcome: "SUCCESS" });
      return archived;
    },
  });
}
