import { Op } from "sequelize";
import { TASK_CATEGORY_CATALOG } from "../domain/taskCategoryCatalog.js";
import { createCollectionSlugBase } from "../domain/taskCollectionPolicy.js";

function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function now() { return new Date().toISOString(); }

async function runDatabaseOperation(operation) {
  try { return await operation(); }
  catch (error) {
    const code = error?.original?.code || error?.parent?.code;
    if (code === "42P01") throw Object.assign(new Error("Task taxonomy database schema is not installed. Apply task_collection_taxonomy.sql to Supabase."), { code: "TASK_TAXONOMY_SCHEMA_NOT_READY", statusCode: 503 });
    throw error;
  }
}

export function createSequelizeTaskTaxonomyRepository({ TaskCollection, TaskCategory, TaskType } = {}) {
  if (!TaskCollection || !TaskCategory || !TaskType) throw new TypeError("Task collection, category and type models are required.");

  return Object.freeze({
    async findOwnedCollection({ collectionId, ownerUserId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCollection.findOne({ where: { id: collectionId, owner_user_id: ownerUserId, status: "ACTIVE" }, attributes: ["id", "owner_user_id"] });
        return row ? plain(row) : null;
      });
    },

    async ensureBuiltInCategories({ collectionId }) {
      return runDatabaseOperation(async () => {
        const timestamp = now();
        await TaskCategory.bulkCreate(TASK_CATEGORY_CATALOG.map((category, index) => ({
          collection_id: collectionId, key: category.key, name: category.name,
          description: category.description, is_builtin: true, sort_order: index,
          status: "ACTIVE", created_at: timestamp, updated_at: timestamp, archived_at: null,
        })), { ignoreDuplicates: true });
      });
    },

    async listCategories({ collectionId, search = "", status = "ACTIVE" }) {
      return runDatabaseOperation(async () => {
        const where = { collection_id: collectionId };
        if (status !== "ALL") where.status = status;
        if (search) where[Op.or] = [{ name: { [Op.iLike]: `%${search}%` } }, { description: { [Op.iLike]: `%${search}%` } }];
        const rows = await TaskCategory.findAll({ where, order: [["sort_order", "ASC"], ["id", "ASC"]] });
        return rows.map(plain);
      });
    },

    async createCategory({ collectionId, values }) {
      return runDatabaseOperation(async () => {
        const base = values.key || createCollectionSlugBase(values.name);
        let key = base, suffix = 1;
        while (await TaskCategory.findOne({ where: { collection_id: collectionId, key }, attributes: ["id"] })) key = `${base}-${suffix++}`;
        const timestamp = now();
        return plain(await TaskCategory.create({ collection_id: collectionId, ...values, key, is_builtin: false, sort_order: 1000, status: "ACTIVE", created_at: timestamp, updated_at: timestamp, archived_at: null }));
      });
    },

    async updateCategory({ collectionId, categoryId, values }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCategory.findOne({ where: { id: categoryId, collection_id: collectionId, is_builtin: false } });
        if (!row) return null;
        await row.update({ ...values, key: row.key, updated_at: now() });
        return plain(row);
      });
    },

    async archiveCategory({ collectionId, categoryId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCategory.findOne({ where: { id: categoryId, collection_id: collectionId, is_builtin: false } });
        if (!row) return null;
        const timestamp = now();
        await row.update({ status: "ARCHIVED", archived_at: timestamp, updated_at: timestamp });
        return plain(row);
      });
    },

    async findActiveCategory({ collectionId, categoryId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCategory.findOne({ where: { id: categoryId, collection_id: collectionId, status: "ACTIVE" } });
        return row ? plain(row) : null;
      });
    },

    async listTaskTypes({ collectionId, categoryId, search = "", status = "ACTIVE" }) {
      return runDatabaseOperation(async () => {
        const where = { collection_id: collectionId, category_id: categoryId };
        if (status !== "ALL") where.status = status;
        if (search) where[Op.or] = [{ name: { [Op.iLike]: `%${search}%` } }, { description: { [Op.iLike]: `%${search}%` } }];
        const rows = await TaskType.findAll({ where, order: [["sort_order", "ASC"], ["id", "ASC"]] });
        return rows.map(plain);
      });
    },

    async createTaskType({ collectionId, categoryId, values }) {
      return runDatabaseOperation(async () => {
        const base = values.key || createCollectionSlugBase(values.name);
        let key = base, suffix = 1;
        while (await TaskType.findOne({ where: { category_id: categoryId, key }, attributes: ["id"] })) key = `${base}-${suffix++}`;
        const timestamp = now();
        return plain(await TaskType.create({ collection_id: collectionId, category_id: categoryId, ...values, key, is_builtin: false, sort_order: 1000, status: "ACTIVE", created_at: timestamp, updated_at: timestamp, archived_at: null }));
      });
    },

    async updateTaskType({ collectionId, categoryId, taskTypeId, values }) {
      return runDatabaseOperation(async () => {
        const row = await TaskType.findOne({ where: { id: taskTypeId, collection_id: collectionId, category_id: categoryId, is_builtin: false } });
        if (!row) return null;
        await row.update({ ...values, key: row.key, updated_at: now() });
        return plain(row);
      });
    },

    async archiveTaskType({ collectionId, categoryId, taskTypeId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskType.findOne({ where: { id: taskTypeId, collection_id: collectionId, category_id: categoryId, is_builtin: false } });
        if (!row) return null;
        const timestamp = now();
        await row.update({ status: "ARCHIVED", archived_at: timestamp, updated_at: timestamp });
        return plain(row);
      });
    },
  });
}
