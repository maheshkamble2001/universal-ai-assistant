import { Op } from "sequelize";
function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function timestamp() { return new Date().toISOString(); }
function dbError(error) {
  const code = error?.original?.code || error?.parent?.code;
  if (code === "42P01") throw Object.assign(new Error("Task dependency schema is not installed. Apply task_relationships_and_lifecycle.sql."), { code: "TASK_DEPENDENCY_SCHEMA_NOT_READY", statusCode: 503 });
  if (code === "23502" && String(error?.original?.column || error?.parent?.column || "").includes("collection_id")) throw Object.assign(new Error("Collection-independent task dependencies are not enabled. Apply task_dependency_collection_independent_migration.sql."), { code: "TASK_DEPENDENCY_MIGRATION_REQUIRED", statusCode: 503 });
  throw error;
}
export function createSequelizeTaskDependencyRepository({ Task, TaskDependency } = {}) {
  if (!Task || !TaskDependency) throw new TypeError("Task and task dependency models are required.");
  return Object.freeze({
    async findOwnedTask({ taskId, ownerUserId }) {
      try {
        const row = await Task.findOne({ where: { id: taskId, owner_user_id: ownerUserId, archived_at: null }, attributes: ["id", "collection_id"] });
        return row ? plain(row) : null;
      } catch (error) { return dbError(error); }
    },
    async list({ taskId, ownerUserId }) {
      try {
        const edges = await TaskDependency.findAll({
          where: { [Op.or]: [{ task_id: taskId }, { depends_on_task_id: taskId }], archived_at: null },
          order: [["id", "ASC"]],
        });
        const rows = edges.map(plain);
        if (!rows.length) return [];
        const relatedIds = [...new Set(rows.map(edge => Number(edge.task_id) === Number(taskId) ? Number(edge.depends_on_task_id) : Number(edge.task_id)))];
        const relatedTasks = await Task.findAll({
          where: { id: { [Op.in]: relatedIds }, owner_user_id: ownerUserId, archived_at: null },
          attributes: ["id", "title", "status", "priority", "collection_id"],
        });
        const byId = new Map(relatedTasks.map(row => { const task = plain(row); return [Number(task.id), task]; }));
        return rows.flatMap(edge => {
          const outgoing = Number(edge.task_id) === Number(taskId);
          const relatedTask = byId.get(outgoing ? Number(edge.depends_on_task_id) : Number(edge.task_id));
          if (!relatedTask) return [];
          return [{ ...edge, direction: outgoing ? "OUTGOING" : "INCOMING", related_task: relatedTask }];
        });
      } catch (error) { return dbError(error); }
    },
    async listBlockingEdges({ ownerUserId }) {
      try {
        const ownedTasks = await Task.findAll({ where: { owner_user_id: ownerUserId, archived_at: null }, attributes: ["id"] });
        const ids = ownedTasks.map(row => Number(plain(row).id));
        if (!ids.length) return [];
        return (await TaskDependency.findAll({
          where: { task_id: { [Op.in]: ids }, depends_on_task_id: { [Op.in]: ids }, dependency_type: "BLOCKS", archived_at: null },
          attributes: ["task_id", "depends_on_task_id"],
        })).map(plain);
      } catch (error) { return dbError(error); }
    },
    async create({ collectionId = null, taskId, dependsOnTaskId, dependencyType, createdByUserId }) {
      try {
        const [row] = await TaskDependency.findOrCreate({
          where: { task_id: taskId, depends_on_task_id: dependsOnTaskId, dependency_type: dependencyType, archived_at: null },
          defaults: { collection_id: collectionId, task_id: taskId, depends_on_task_id: dependsOnTaskId, dependency_type: dependencyType, created_by_user_id: createdByUserId, created_at: timestamp(), archived_at: null },
        });
        return plain(row);
      } catch (error) { return dbError(error); }
    },
    async archive({ taskId, dependencyId }) {
      try {
        const row = await TaskDependency.findOne({ where: { id: dependencyId, task_id: taskId, archived_at: null } });
        if (!row) return false;
        await row.update({ archived_at: timestamp() });
        return true;
      } catch (error) { return dbError(error); }
    },
  });
}
