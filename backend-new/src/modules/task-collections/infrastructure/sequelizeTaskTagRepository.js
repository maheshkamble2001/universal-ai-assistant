import { Op } from "sequelize";

function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function timestamp() { return new Date().toISOString(); }

async function runDatabaseOperation(operation) {
  try { return await operation(); }
  catch (error) {
    const code = error?.original?.code || error?.parent?.code;
    if (code === "42P01") {
      throw Object.assign(new Error("Task tags database schema is not installed. Apply task_tags.sql to Supabase."), {
        code: "TASK_TAGS_SCHEMA_NOT_READY", statusCode: 503,
      });
    }
    throw error;
  }
}

export function createSequelizeTaskTagRepository({ TaskCollection, TaskTag } = {}) {
  if (!TaskCollection || !TaskTag) throw new TypeError("Task collection and tag models are required.");

  return Object.freeze({
    async findOwnedCollection({ collectionId, ownerUserId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCollection.findOne({
          where: { id: collectionId, owner_user_id: ownerUserId, status: "ACTIVE" },
          attributes: ["id", "owner_user_id"],
        });
        return row ? plain(row) : null;
      });
    },

    async listTags({ collectionId, search = "", status = "ACTIVE" }) {
      return runDatabaseOperation(async () => {
        const where = { collection_id: collectionId };
        if (status === "ACTIVE") where.archived_at = null;
        if (status === "ARCHIVED") where.archived_at = { [Op.not]: null };
        if (search) where[Op.or] = [
          { name: { [Op.iLike]: `%${search}%` } },
          { description: { [Op.iLike]: `%${search}%` } },
          { key: { [Op.iLike]: `%${search}%` } },
        ];
        const rows = await TaskTag.findAll({
          where,
          order: [["name", "ASC"], ["id", "ASC"]],
        });
        return rows.map(plain);
      });
    },

    async createTag({ collectionId, ownerUserId, values }) {
      return runDatabaseOperation(async () => {
        const now = timestamp();
        const row = await TaskTag.create({
          collection_id: collectionId,
          ...values,
          created_by_user_id: ownerUserId,
          created_at: now,
          updated_at: now,
          archived_at: null,
        });
        return plain(row);
      });
    },

    async updateTag({ collectionId, tagId, values }) {
      return runDatabaseOperation(async () => {
        const row = await TaskTag.findOne({ where: { id: tagId, collection_id: collectionId, archived_at: null } });
        if (!row) return null;
        await row.update({ name: values.name, color: values.color, description: values.description, updated_at: timestamp() });
        return plain(row);
      });
    },

    async archiveTag({ collectionId, tagId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskTag.findOne({ where: { id: tagId, collection_id: collectionId, archived_at: null } });
        if (!row) return null;
        const now = timestamp();
        await row.update({ archived_at: now, updated_at: now });
        return plain(row);
      });
    },
  });
}
