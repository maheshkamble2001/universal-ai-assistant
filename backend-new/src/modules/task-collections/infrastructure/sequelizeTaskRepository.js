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

export function createSequelizeTaskRepository({ TaskCollection, TaskCategory, TaskType, Task, TaskTag, TaskTagAssignment, TaskStatusHistory = null, TaskClassificationLink = null, TaskResourceAssignment = null, TaskAssignment = null, TaskDependency = null, TaskActivityLog = null, TaskExecutionHistory = null, TaskAIAuditLog = null, TaskContext = null } = {}) {
  if (!TaskCollection || !TaskCategory || !TaskType || !Task || !TaskTag || !TaskTagAssignment) throw new TypeError("Task collection, taxonomy, task and tag assignment models are required.");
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
    async findActiveTags({ collectionId, tagIds }) {
      return runDatabaseOperation(async () => {
        const rows = await TaskTag.findAll({ where: { collection_id: collectionId, id: { [Op.in]: tagIds }, archived_at: null }, attributes: ["id"] });
        return rows.map(row => Number(plain(row).id));
      });
    },
    async listOwned({ collectionId, ownerUserId, limit, offset, search = "", status = "ALL", priority = "ALL", source = "ALL", dueDateFrom = null, dueDateTo = null, categoryId = null, tagIds = [], domainKey = null, collectionScope = "ALL", dependencyFilter = "ALL", parentTaskId = null, classificationType = null, classificationId = null }) {
      return runDatabaseOperation(async () => {
        const where = { owner_user_id: ownerUserId, archived_at: null };
        if (collectionId !== undefined && collectionId !== null) where.collection_id = collectionId;
        if (collectionScope === "INDEPENDENT") where.collection_id = null;
        else if (collectionScope === "LINKED") where.collection_id = { [Op.not]: null };
        if (domainKey) where.domain_key = domainKey;
        if (parentTaskId === "ROOT") where.parent_task_id = null;
        else if (parentTaskId === "CHILDREN") where.parent_task_id = { [Op.not]: null };
        else if (parentTaskId !== null && parentTaskId !== undefined) where.parent_task_id = parentTaskId;
        if (status !== "ALL") where.status = status;
        if (priority !== "ALL") where.priority = priority;
        if (source !== "ALL") where.source = source;
        if (dueDateFrom || dueDateTo) {
          where.due_at = {};
          if (dueDateFrom) where.due_at[Op.gte] = dueDateFrom;
          if (dueDateTo) where.due_at[Op.lte] = dueDateTo;
        }
        if (categoryId) where.category_id = categoryId;
        if (tagIds.length) {
          const assignments = await TaskTagAssignment.findAll({ where: { collection_id: collectionId, tag_id: { [Op.in]: tagIds } }, attributes: ["task_id"], group: ["task_id"] });
          const taskIds = assignments.map(row => Number(plain(row).task_id));
          if (!taskIds.length) return { count: 0, rows: [] };
          where.id = { [Op.in]: taskIds };
        }
        if (classificationType || classificationId) {
          if (!TaskClassificationLink || !classificationType || !classificationId) return { count: 0, rows: [] };
          const links = await TaskClassificationLink.findAll({ where: { classification_type: classificationType, classification_id: classificationId, archived_at: null }, attributes: ["task_id"] });
          const linkedTaskIds = links.map(row => Number(plain(row).task_id));
          if (!linkedTaskIds.length) return { count: 0, rows: [] };
          where.id = { ...(where.id || {}), [Op.in]: linkedTaskIds };
        }
        if (dependencyFilter !== "ALL") {
          if (!TaskDependency) return { count: 0, rows: [] };
          const ownedRows = await Task.findAll({ where: { owner_user_id: ownerUserId, archived_at: null }, attributes: ["id"] });
          const ownedIds = ownedRows.map(row => Number(plain(row).id));
          if (!ownedIds.length) return { count: 0, rows: [] };
          const edges = await TaskDependency.findAll({ where: { archived_at: null, [Op.or]: [{ task_id: { [Op.in]: ownedIds } }, { depends_on_task_id: { [Op.in]: ownedIds } }] }, attributes: ["task_id", "depends_on_task_id"] });
          const ownedIdSet = new Set(ownedIds);
          const dependencyTaskIds = [...new Set(edges.flatMap(edge => { const value = plain(edge); return [Number(value.task_id), Number(value.depends_on_task_id)]; }).filter(value => ownedIdSet.has(value)))];
          if (dependencyFilter === "HAS") {
            if (!dependencyTaskIds.length) return { count: 0, rows: [] };
            where.id = { ...(where.id || {}), [Op.in]: dependencyTaskIds };
          } else if (dependencyTaskIds.length) where.id = { ...(where.id || {}), [Op.notIn]: dependencyTaskIds };
        }
        if (search) where[Op.or] = [{ title: { [Op.iLike]: `%${search}%` } }, { description: { [Op.iLike]: `%${search}%` } }];
        const result = await Task.findAndCountAll({ where, order: [["updated_at", "DESC"], ["id", "DESC"]], limit, offset });
        return { count: Number(result.count), rows: result.rows.map(plain) };
      });
    },
    async findOwnedById({ collectionId, ownerUserId, taskId }) {
      return runDatabaseOperation(async () => {
        const row = await Task.findOne({
          where: { id: taskId, ...(collectionId !== undefined ? { collection_id: collectionId } : {}), owner_user_id: ownerUserId, archived_at: null },
          ...(TaskStatusHistory ? { include: [{ model: TaskStatusHistory, as: "statusHistory", separate: true, order: [["changed_at", "DESC"], ["id", "DESC"]] }] } : {}),
        });
        return row ? plain(row) : null;
      });
    },
    async create({ collectionId, ownerUserId, createdByUserId, values }) {
      return runDatabaseOperation(async () => {
        const now = timestamp();
        const attributes = {
          collection_id: collectionId ?? null, owner_user_id: ownerUserId, created_by_user_id: createdByUserId,
          category_id: values.categoryId, task_type_id: values.taskTypeId, parent_task_id: values.parentTaskId ?? null, domain_key: values.domainKey ?? null, title: values.title,
          description: values.description, status: values.status, priority: values.priority,
          source: values.source, due_at: values.dueAt, completed_at: values.status === "DONE" ? now : null,
          created_at: now, updated_at: now, archived_at: null,
        };
        if (!TaskStatusHistory) return plain(await Task.create(attributes));
        return Task.sequelize.transaction(async transaction => {
          const row = await Task.create(attributes, { transaction });
          await TaskStatusHistory.create({
            collection_id: collectionId ?? null, task_id: row.id, previous_status: null, next_status: values.status,
            changed_by_user_id: createdByUserId, change_source: values.source === "AI" ? "AI" : "MANUAL",
            note: "Initial task status.", changed_at: now,
          }, { transaction });
          return plain(row);
        });
      });
    },
    async updateOwned({ collectionId, ownerUserId, taskId, values }) {
      return runDatabaseOperation(async () => {
        const row = await Task.findOne({ where: { id: taskId, ...(collectionId !== undefined ? { collection_id: collectionId } : {}), owner_user_id: ownerUserId, archived_at: null } });
        if (!row) return null;
        const now = timestamp(), updates = { updated_at: now };
        if (values.categoryId !== undefined) updates.category_id = values.categoryId;
        if (values.taskTypeId !== undefined) updates.task_type_id = values.taskTypeId;
        if (values.parentTaskId !== undefined) updates.parent_task_id = values.parentTaskId;
        if (values.domainKey !== undefined) updates.domain_key = values.domainKey;
        if (values.title !== undefined) updates.title = values.title;
        if (values.description !== undefined) updates.description = values.description;
        if (values.status !== undefined) {
          updates.status = values.status;
          updates.completed_at = values.status === "DONE" ? (row.completed_at || now) : null;
        }
        if (values.priority !== undefined) updates.priority = values.priority;
        if (values.dueAt !== undefined) updates.due_at = values.dueAt;
        if (!TaskStatusHistory || (values.status === undefined || values.status === row.status)) {
          await row.update(updates);
          return plain(row);
        }
        return Task.sequelize.transaction(async transaction => {
          const previousStatus = row.status;
          await row.update(updates, { transaction });
          await TaskStatusHistory.create({
            collection_id: collectionId ?? null, task_id: taskId, previous_status: previousStatus, next_status: values.status,
            changed_by_user_id: ownerUserId, change_source: "MANUAL", note: "Task status updated.", changed_at: now,
          }, { transaction });
          return plain(row);
        });
      });
    },
    async archiveOwned({ collectionId, ownerUserId, taskId }) {
      return runDatabaseOperation(async () => Task.sequelize.transaction(async transaction => {
        const row = await Task.findOne({ where: { id: taskId, ...(collectionId !== undefined ? { collection_id: collectionId } : {}), owner_user_id: ownerUserId, archived_at: null }, transaction });
        if (!row) return null;
        if (TaskExecutionHistory) {
          const runningExecution = await TaskExecutionHistory.findOne({
            where: { owner_user_id: ownerUserId, task_id: taskId, status: "RUNNING" },
            transaction,
          });
          if (runningExecution) return { blockedByRunningExecution: true };
        }
        if (TaskActivityLog) {
          const latestQueueActivity = await TaskActivityLog.findOne({
            where: { task_id: taskId },
            order: [["occurred_at", "DESC"], ["id", "DESC"]],
            transaction,
          });
          const latestEvent = String(latestQueueActivity?.event_type || "").toUpperCase();
          if (["STARTED", "RESUMED"].includes(latestEvent)) return { blockedByActiveQueue: true };
        }
        const now = timestamp();
        await row.update({ archived_at: now, updated_at: now }, { transaction });
        if (TaskClassificationLink) {
          await TaskClassificationLink.update(
            { archived_at: now },
            { where: { task_id: taskId, collection_id: row.collection_id ?? null, archived_at: null }, transaction },
          );
        }
        if (TaskResourceAssignment) {
          await TaskResourceAssignment.update(
            { status: "ARCHIVED", is_primary: false, archived_at: now, updated_at: now },
            { where: { task_id: taskId, status: "ACTIVE", archived_at: null }, transaction },
          );
        }
        if (TaskAssignment) {
          await TaskAssignment.update(
            { status: "ARCHIVED", archived_at: now },
            { where: { task_id: taskId, status: "ACTIVE", archived_at: null }, transaction },
          );
        }
        if (TaskDependency) {
          await TaskDependency.update(
            { archived_at: now },
            { where: { [Op.or]: [{ task_id: taskId }, { depends_on_task_id: taskId }], archived_at: null }, transaction },
          );
        }
        return plain(row);
      }));
    },
    async hardDeleteOwned({ ownerUserId, taskId }) {
      return runDatabaseOperation(async () => Task.sequelize.transaction(async transaction => {
        const row = await Task.findOne({ where: { id: taskId, owner_user_id: ownerUserId, archived_at: null }, transaction });
        if (!row) return null;
        const childCount = await Task.count({ where: { parent_task_id: taskId }, transaction });
        if (childCount > 0) return { blockedByChildren: true };
        const historyModels = [TaskStatusHistory, TaskActivityLog, TaskExecutionHistory, TaskAIAuditLog].filter(Boolean);
        for (const HistoryModel of historyModels) {
          const historyCount = await HistoryModel.count({ where: { task_id: taskId }, transaction });
          if (historyCount > 0) return { blockedByHistory: true };
        }
        await TaskTagAssignment.destroy({ where: { task_id: taskId }, transaction });
        if (TaskStatusHistory) await TaskStatusHistory.destroy({ where: { task_id: taskId }, transaction });
        if (TaskContext) await TaskContext.destroy({ where: { task_id: taskId }, transaction });
        if (TaskClassificationLink) {
          await TaskClassificationLink.destroy({
            where: { task_id: taskId, collection_id: row.collection_id ?? null },
            transaction,
          });
        }
        if (TaskResourceAssignment) {
          await TaskResourceAssignment.destroy({ where: { task_id: taskId, owner_user_id: ownerUserId }, transaction });
        }
        if (TaskAssignment) await TaskAssignment.destroy({ where: { task_id: taskId }, transaction });
        if (TaskDependency) await TaskDependency.destroy({ where: { [Op.or]: [{ task_id: taskId }, { depends_on_task_id: taskId }] }, transaction });
        await row.destroy({ transaction });
        return { id: taskId, deleted: true };
      }));
    },
  });
}
