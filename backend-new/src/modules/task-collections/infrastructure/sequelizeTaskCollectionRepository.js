import { Op } from "sequelize";
import { createCollectionSlugBase } from "../domain/taskCollectionPolicy.js";

function plain(row) {
  return row?.get ? row.get({ plain: true }) : row;
}

async function runDatabaseOperation(operation) {
  try {
    return await operation();
  } catch (error) {
    const databaseCode = error?.original?.code || error?.parent?.code;
    if (databaseCode === "42P01") {
      throw Object.assign(new Error("Task Collections database schema is not installed. Apply src/database/schema/task_collections.sql to Supabase."), {
        code: "TASK_COLLECTIONS_SCHEMA_NOT_READY",
        statusCode: 503,
      });
    }
    throw error;
  }
}

export function createSequelizeTaskCollectionRepository({ TaskCollection, classificationModels = {} } = {}) {
  if (!TaskCollection) throw new TypeError("A registered TaskCollection model is required.");

  return Object.freeze({
    async findVisibleClassification({ classificationType, classificationId, ownerUserId }) {
      const Model = classificationModels[classificationType];
      if (!Model) return null;
      return runDatabaseOperation(async () => {
        const row = await Model.findOne({ where: { id: classificationId, status: "ACTIVE", [Op.or]: [{ visibility_scope: "SYSTEM" }, { visibility_scope: "PERSONAL", owner_user_id: ownerUserId }] }, attributes: ["id", "attributes_json"] });
        return row ? plain(row) : null;
      });
    },
    async listOwned({ ownerUserId, limit = 20, offset = 0, search = "", status = "ACTIVE" } = {}) {
      return runDatabaseOperation(async () => {
        const where = { owner_user_id: ownerUserId };
        if (status !== "ALL") where.status = status;
        if (search) where[Op.or] = [
          { name: { [Op.iLike]: `%${search}%` } },
          { description: { [Op.iLike]: `%${search}%` } },
        ];
        const result = await TaskCollection.findAndCountAll({
          where,
          attributes: ["id", "name", "slug", "description", "owner_user_id", "workspace_id", "domain_key", "primary_management_type", "primary_management_record_id", "visibility", "source", "status", "created_at", "updated_at", "archived_at"],
          order: [["updated_at", "DESC"], ["id", "DESC"]],
          limit,
          offset,
        });
        return { count: Number(result.count), rows: result.rows.map(plain) };
      });
    },

    async findOwnedById({ id, ownerUserId } = {}) {
      return runDatabaseOperation(async () => {
        const row = await TaskCollection.findOne({
          where: { id, owner_user_id: ownerUserId },
          attributes: ["id", "name", "slug", "description", "owner_user_id", "workspace_id", "domain_key", "primary_management_type", "primary_management_record_id", "visibility", "source", "status", "created_at", "updated_at", "archived_at"],
        });
        return row ? plain(row) : null;
      });
    },

    async create({ values, ownerUserId }) {
      return runDatabaseOperation(async () => {
        const slugBase = createCollectionSlugBase(values.name);
        let slug = slugBase;
        let suffix = 1;
        while (await TaskCollection.findOne({ where: { slug }, attributes: ["id"] })) {
          slug = `${slugBase}-${suffix++}`;
        }
        const now = new Date().toISOString();
        const row = await TaskCollection.create({
          ...values,
          slug,
          owner_user_id: ownerUserId,
          workspace_id: null,
          domain_key: values.domainKey,
          primary_management_type: values.primaryManagementType,
          primary_management_record_id: values.primaryManagementRecordId,
          created_at: now,
          updated_at: now,
          archived_at: null,
        });
        return plain(row);
      });
    },

    async updateOwned({ id, ownerUserId, values }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCollection.findOne({ where: { id, owner_user_id: ownerUserId } });
        if (!row) return null;
        const updates = { name: values.name, description: values.description, visibility: values.visibility, source: values.source, status: values.status, domain_key: values.domainKey, primary_management_type: values.primaryManagementType, primary_management_record_id: values.primaryManagementRecordId, updated_at: new Date().toISOString() };
        if (values.status === "ARCHIVED" && row.status !== "ARCHIVED") updates.archived_at = updates.updated_at;
        if (values.status === "ACTIVE" && row.status === "ARCHIVED") updates.archived_at = null;
        await row.update(updates);
        return plain(row);
      });
    },

    async archiveOwned({ id, ownerUserId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCollection.findOne({ where: { id, owner_user_id: ownerUserId } });
        if (!row) return null;
        const now = new Date().toISOString();
        await row.update({ status: "ARCHIVED", archived_at: now, updated_at: now });
        return plain(row);
      });
    },
  });
}
