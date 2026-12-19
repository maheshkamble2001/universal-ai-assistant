import { CLASSIFICATION_TYPES } from "../../../database/models/registerClassificationModels.js";

function problem(message, code, statusCode = 400) { throw Object.assign(new Error(message), { code, statusCode }); }
function positiveId(value, label) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) problem(`A valid ${label} is required.`, "VALIDATION_ERROR");
  return parsed;
}
const TYPES = new Set(CLASSIFICATION_TYPES.map(item => item.key));
const RELATIONSHIPS = new Set(["RELATED_TO", "REQUIRES", "ENABLES", "APPLIES_TO", "SUPPORTS", "DELIVERS", "USES", "PERFORMED_BY"]);

export function createTaskClassificationLinkService({ repository } = {}) {
  const required = ["findOwnedCollection", "findOwnedTask", "findVisibleClassification", "list", "create", "updateRelationship", "archive"];
  if (!repository || !required.every(key => typeof repository[key] === "function")) throw new TypeError("A complete task classification repository is required.");
  async function assertOwnedTask(collectionId, taskId, ownerUserId) {
    const collection = collectionId == null ? null : await repository.findOwnedCollection({ collectionId, ownerUserId });
    if (collectionId != null && !collection) problem("Task collection was not found.", "NOT_FOUND", 404);
    const task = await repository.findOwnedTask({ collectionId: collectionId ?? null, taskId, ownerUserId });
    if (!task) problem("Task was not found.", "NOT_FOUND", 404);
    return { collection, task };
  }
  return Object.freeze({
    async list({ collectionId, taskId, ownerUserId } = {}) {
      const collection = collectionId == null ? null : positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), owner = positiveId(ownerUserId, "user id");
      await assertOwnedTask(collection, task, owner);
      return repository.list({ collectionId: collection, taskId: task });
    },
    async listForAI({ collectionId, taskId, ownerUserId } = {}) {
      const collection = collectionId == null ? null : positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), owner = positiveId(ownerUserId, "user id");
      const { collection: collectionRecord, task: taskRecord } = await assertOwnedTask(collection, task, owner);
      const taskDomain = taskRecord.domain_key || collectionRecord?.domain_key || null;
      const links = await repository.list({ collectionId: collection, taskId: task });
      const resolved = await Promise.all(links.map(async link => {
        const type = String(link.classification_type || "").trim().toLowerCase();
        const recordId = positiveId(link.classification_id, "classification id");
        if (!TYPES.has(type)) return null;
        const record = await repository.findVisibleClassification({ classificationType: type, classificationId: recordId, ownerUserId: owner });
        if (!record) return null;
        let attrs = record.attributes_json || {};
        if (typeof attrs === "string") { try { attrs = JSON.parse(attrs); } catch { attrs = {}; } }
        if (!attrs || typeof attrs !== "object" || Array.isArray(attrs)) attrs = {};
        if (taskDomain && attrs.domainKey !== taskDomain) return null;
        return {
          classificationType: type,
          classificationId: recordId,
          name: String(record.name || "").slice(0, 180),
          slug: String(record.slug || "").slice(0, 180),
          relationshipType: String(link.relationship_type || "RELATED_TO").slice(0, 40),
        };
      }));
      return resolved.filter(Boolean);
    },
    async create({ collectionId, taskId, ownerUserId, input = {} } = {}) {
      const collection = collectionId == null ? null : positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), owner = positiveId(ownerUserId, "user id");
      const { collection: collectionRecord, task: taskRecord } = await assertOwnedTask(collection, task, owner);
      const type = String(input.classificationType || "").trim().toLowerCase();
      if (!TYPES.has(type)) problem("Classification type is not supported.", "CLASSIFICATION_TYPE_INVALID");
      const recordId = positiveId(input.classificationId, "classification id");
      const relationshipType = String(input.relationshipType || "RELATED_TO").trim().toUpperCase();
      if (!RELATIONSHIPS.has(relationshipType)) problem("Relationship type is not supported.", "TASK_CLASSIFICATION_RELATIONSHIP_INVALID");
      const record = await repository.findVisibleClassification({ classificationType: type, classificationId: recordId, ownerUserId: owner });
      if (!record) problem("Active classification record was not found or is not accessible.", "CLASSIFICATION_RECORD_NOT_FOUND", 404);
      const taskDomain = taskRecord.domain_key || collectionRecord?.domain_key || null;
      if (taskDomain) {
        let attrs = record.attributes_json || {};
        if (typeof attrs === "string") { try { attrs = JSON.parse(attrs); } catch { attrs = {}; } }
        if (attrs.domainKey !== taskDomain) problem("Task classification must belong to the same domain as its Task Collection.", "TASK_CLASSIFICATION_DOMAIN_MISMATCH", 409);
      }
      await repository.create({ collectionId: collection, taskId: task, classificationType: type, classificationId: recordId, relationshipType, createdByUserId: owner });
      return repository.list({ collectionId: collection, taskId: task });
    },
    async updateRelationship({ collectionId, taskId, linkId, ownerUserId, relationshipType } = {}) {
      const collection = collectionId == null ? null : positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), link = positiveId(linkId, "link id"), owner = positiveId(ownerUserId, "user id");
      await assertOwnedTask(collection, task, owner);
      const relationship = String(relationshipType || "").trim().toUpperCase();
      if (!RELATIONSHIPS.has(relationship)) problem("Relationship type is not supported.", "TASK_CLASSIFICATION_RELATIONSHIP_INVALID");
      if (!await repository.updateRelationship({ collectionId: collection, taskId: task, linkId: link, relationshipType: relationship })) problem("Task classification link was not found.", "TASK_CLASSIFICATION_LINK_NOT_FOUND", 404);
      return repository.list({ collectionId: collection, taskId: task });
    },
    async archive({ collectionId, taskId, linkId, ownerUserId } = {}) {
      const collection = collectionId == null ? null : positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), link = positiveId(linkId, "link id"), owner = positiveId(ownerUserId, "user id");
      await assertOwnedTask(collection, task, owner);
      if (!await repository.archive({ collectionId: collection, taskId: task, linkId: link })) problem("Task classification link was not found.", "TASK_CLASSIFICATION_LINK_NOT_FOUND", 404);
      return repository.list({ collectionId: collection, taskId: task });
    },
  });
}
