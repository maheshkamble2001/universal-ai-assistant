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
    async list({ taskId }) {
      try { return (await TaskDependency.findAll({ where: { task_id: taskId, archived_at: null }, order: [["id", "ASC"]] })).map(plain); }
      catch (error) { return dbError(error); }
    },
    async listBlockingEdges({ ownerUserId }) {
      try {
        const ownedTasks = await Task.findAll({ where: { owner_user_id: ownerUserId, archived_at: null }, attributes: ["id"] });
        const ids = ownedTasks.map(row => Number(plain(row).id));
        if (!ids.length) return [];
        const { Op } = Task.sequelize.constructor;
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
