import { Op } from "sequelize";

function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function timestamp() { return new Date().toISOString(); }

async function runDatabaseOperation(operation) {
  try { return await operation(); }
  catch (error) {
    const code = error?.original?.code || error?.parent?.code;
    if (code === "42P01") throw Object.assign(new Error("Tasks database schema is not installed. Apply task_items.sql to Supabase."), { code: "TASK_SCHEMA_NOT_READY", statusCode: 503 });
    throw error;
  }
}

export function createSequelizeTaskRepository({ TaskCollection, TaskCategory, TaskType, Task } = {}) {
  if (!TaskCollection || !TaskCategory || !TaskType || !Task) throw new TypeError("Task collection, taxonomy and task models are required.");
  return Object.freeze({
    async findOwnedCollection({ collectionId, ownerUserId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCollection.findOne({ where: { id: collectionId, owner_user_id: ownerUserId, status: "ACTIVE" }, attributes: ["id", "owner_user_id"] });
        return row ? plain(row) : null;
      });
    },
    async findActiveCategory({ collectionId, categoryId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCategory.findOne({ where: { id: categoryId, collection_id: collectionId, status: "ACTIVE" }, attributes: ["id"] });
        return row ? plain(row) : null;
      });
    },
    async findActiveTaskType({ collectionId, categoryId, taskTypeId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskType.findOne({ where: { id: taskTypeId, collection_id: collectionId, category_id: categoryId, status: "ACTIVE" }, attributes: ["id"] });
        return row ? plain(row) : null;
      });
    },
    async listOwned({ collectionId, ownerUserId, limit, offset, search = "", status = "ALL", priority = "ALL", categoryId = null }) {
      return runDatabaseOperation(async () => {
        const where = { collection_id: collectionId, owner_user_id: ownerUserId, archived_at: null };
        if (status !== "ALL") where.status = status;
        if (priority !== "ALL") where.priority = priority;
        if (categoryId) where.category_id = categoryId;
        if (search) where[Op.or] = [{ title: { [Op.iLike]: `%${search}%` } }, { description: { [Op.iLike]: `%${search}%` } }];
        const result = await Task.findAndCountAll({ where, order: [["updated_at", "DESC"], ["id", "DESC"]], limit, offset });
        return { count: Number(result.count), rows: result.rows.map(plain) };
      });
    },
    async findOwnedById({ collectionId, ownerUserId, taskId }) {
      return runDatabaseOperation(async () => {
        const row = await Task.findOne({ where: { id: taskId, collection_id: collectionId, owner_user_id: ownerUserId, archived_at: null } });
        return row ? plain(row) : null;
      });
    },
    async create({ collectionId, ownerUserId, createdByUserId, values }) {
      return runDatabaseOperation(async () => {
        const now = timestamp();
        return plain(await Task.create({
          collection_id: collectionId, owner_user_id: ownerUserId, created_by_user_id: createdByUserId,
          category_id: values.categoryId, task_type_id: values.taskTypeId, title: values.title,
          description: values.description, status: values.status, priority: values.priority,
          source: values.source, due_at: values.dueAt, completed_at: values.status === "DONE" ? now : null,
          created_at: now, updated_at: now, archived_at: null,
        }));
      });
    },
    async updateOwned({ collectionId, ownerUserId, taskId, values }) {
      return runDatabaseOperation(async () => {
        const row = await Task.findOne({ where: { id: taskId, collection_id: collectionId, owner_user_id: ownerUserId, archived_at: null } });
        if (!row) return null;
        const now = timestamp(), updates = { updated_at: now };
        if (values.categoryId !== undefined) updates.category_id = values.categoryId;
        if (values.taskTypeId !== undefined) updates.task_type_id = values.taskTypeId;
        if (values.title !== undefined) updates.title = values.title;
        if (values.description !== undefined) updates.description = values.description;
        if (values.status !== undefined) {
          updates.status = values.status;
          updates.completed_at = values.status === "DONE" ? (row.completed_at || now) : null;
        }
        if (values.priority !== undefined) updates.priority = values.priority;
        if (values.dueAt !== undefined) updates.due_at = values.dueAt;
        await row.update(updates);
        return plain(row);
      });
    },
    async archiveOwned({ collectionId, ownerUserId, taskId }) {
      return runDatabaseOperation(async () => {
        const row = await Task.findOne({ where: { id: taskId, collection_id: collectionId, owner_user_id: ownerUserId, archived_at: null } });
        if (!row) return null;
        const now = timestamp();
        await row.update({ archived_at: now, updated_at: now });
        return plain(row);
      });
    },
  });
}
