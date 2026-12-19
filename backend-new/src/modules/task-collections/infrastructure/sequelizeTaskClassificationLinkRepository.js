import { Op } from "sequelize";
import { CLASSIFICATION_TYPES } from "../../../database/models/registerClassificationModels.js";

function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function timestamp() { return new Date().toISOString(); }
const TYPE_KEYS = new Set(CLASSIFICATION_TYPES.map(item => item.key));

function dbError(error) {
  const code = error?.original?.code || error?.parent?.code;
  if (code === "42P01") throw Object.assign(new Error("Task classification link schema is not installed. Apply task_relationships_and_lifecycle.sql."), { code: "TASK_CLASSIFICATION_SCHEMA_NOT_READY", statusCode: 503 });
  throw error;
}

export function createSequelizeTaskClassificationLinkRepository({ TaskCollection, Task, TaskClassificationLink, classificationModels } = {}) {
  if (!TaskCollection || !Task || !TaskClassificationLink || !classificationModels) throw new TypeError("Task and classification models are required.");
  return Object.freeze({
    async findOwnedTask({ collectionId, taskId, ownerUserId }) {
      try {
        const row = await Task.findOne({ where: { id: taskId, collection_id: collectionId ?? null, owner_user_id: ownerUserId, archived_at: null }, attributes: ["id", "collection_id", "domain_key", "title", "description"] });
        return row ? plain(row) : null;
      } catch (error) { return dbError(error); }
    },
    async findOwnedCollection({ collectionId, ownerUserId }) {
      try {
        const row = await TaskCollection.findOne({ where: { id: collectionId, owner_user_id: ownerUserId, status: "ACTIVE" }, attributes: ["id", "domain_key"] });
        return row ? plain(row) : null;
      } catch (error) { return dbError(error); }
    },
    async findVisibleClassification({ classificationType, classificationId, ownerUserId }) {
      if (!TYPE_KEYS.has(classificationType)) return null;
      const Model = classificationModels[classificationType];
      if (!Model) return null;
      try {
        const row = await Model.findOne({ where: {
          id: classificationId, status: "ACTIVE",
          [Op.or]: [{ visibility_scope: "SYSTEM" }, { visibility_scope: "PERSONAL", owner_user_id: ownerUserId }],
        }, attributes: ["id", "name", "slug", "status", "visibility_scope", "owner_user_id", "attributes_json"] });
        return row ? plain(row) : null;
      } catch (error) { return dbError(error); }
    },
    async searchVisibleClassifications({ ownerUserId, searchTerms = [], limitPerType = 5 }) {
      const terms = [...new Set(searchTerms.map(value => String(value || "").trim()).filter(Boolean))].slice(0, 8);
      if (!terms.length) return [];
      const visibility = { [Op.or]: [
        { visibility_scope: "SYSTEM" },
        { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
      ] };
      const matching = { [Op.or]: terms.flatMap(term => {
        const pattern = `%${term}%`;
        return [
          { name: { [Op.iLike]: pattern } },
          { slug: { [Op.iLike]: pattern } },
          { description: { [Op.iLike]: pattern } },
          { code: { [Op.iLike]: pattern } },
        ];
      }) };
      const where = { status: "ACTIVE", archived_at: null, [Op.and]: [visibility, matching] };
      try {
        const groups = await Promise.all(CLASSIFICATION_TYPES.map(async definition => {
          const Model = classificationModels[definition.key];
          if (!Model) return [];
          const rows = await Model.findAll({
            where,
            attributes: ["id", "name", "slug", "description", "attributes_json"],
            order: [["name", "ASC"], ["id", "ASC"]],
            limit: Math.min(10, Math.max(1, Number(limitPerType) || 5)),
          });
          return rows.map(row => ({ classificationType: definition.key, ...plain(row) }));
        }));
        return groups.flat();
      } catch (error) { return dbError(error); }
    },
    async list({ collectionId, taskId }) {
      try {
        const rows = await TaskClassificationLink.findAll({ where: { collection_id: collectionId ?? null, task_id: taskId, archived_at: null }, order: [["classification_type", "ASC"], ["classification_id", "ASC"], ["id", "ASC"]] });
        return rows.map(plain);
      } catch (error) { return dbError(error); }
    },
    async findActiveLink({ collectionId, taskId, classificationType, classificationId, relationshipType }) {
      try {
        const row = await TaskClassificationLink.findOne({ where: { collection_id: collectionId ?? null, task_id: taskId, classification_type: classificationType, classification_id: classificationId, relationship_type: relationshipType, archived_at: null } });
        return row ? plain(row) : null;
      } catch (error) { return dbError(error); }
    },
    async create({ collectionId, taskId, classificationType, classificationId, relationshipType, createdByUserId }) {
      try {
        const now = timestamp();
        const [row] = await TaskClassificationLink.findOrCreate({
          where: { collection_id: collectionId ?? null, task_id: taskId, classification_type: classificationType, classification_id: classificationId, relationship_type: relationshipType, archived_at: null },
          defaults: { collection_id: collectionId ?? null, task_id: taskId, classification_type: classificationType, classification_id: classificationId, relationship_type: relationshipType, source: "MANUAL", created_by_user_id: createdByUserId, created_at: now, archived_at: null },
        });
        return plain(row);
      } catch (error) { return dbError(error); }
    },
    async updateRelationship({ collectionId, taskId, linkId, relationshipType }) {
      try {
        const row = await TaskClassificationLink.findOne({ where: { id: linkId, collection_id: collectionId ?? null, task_id: taskId, archived_at: null } });
        if (!row) return false;
        await row.update({ relationship_type: relationshipType });
        return true;
      } catch (error) { return dbError(error); }
    },
    async archive({ collectionId, taskId, linkId }) {
      try {
        const row = await TaskClassificationLink.findOne({ where: { id: linkId, collection_id: collectionId ?? null, task_id: taskId, archived_at: null } });
        if (!row) return false;
        await row.update({ archived_at: timestamp() });
        return true;
      } catch (error) { return dbError(error); }
    },
  });
}
