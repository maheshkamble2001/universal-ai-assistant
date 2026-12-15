function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function timestamp() { return new Date().toISOString(); }
function dbError(error) {
  const code = error?.original?.code || error?.parent?.code;
  if (code === "42P01") throw Object.assign(new Error("Task dependency schema is not installed. Apply task_relationships_and_lifecycle.sql."), { code: "TASK_DEPENDENCY_SCHEMA_NOT_READY", statusCode: 503 });
  throw error;
}
export function createSequelizeTaskDependencyRepository({ TaskCollection, Task, TaskDependency } = {}) {
  if (!TaskCollection || !Task || !TaskDependency) throw new TypeError("Task dependency models are required.");
  return Object.freeze({
    async findOwnedCollection({ collectionId, ownerUserId }) {
      try { const row = await TaskCollection.findOne({ where: { id: collectionId, owner_user_id: ownerUserId, status: "ACTIVE" }, attributes: ["id"] }); return row ? plain(row) : null; }
      catch (error) { return dbError(error); }
    },
    async findOwnedTask({ collectionId, taskId, ownerUserId }) {
      try { const row = await Task.findOne({ where: { id: taskId, collection_id: collectionId, owner_user_id: ownerUserId, archived_at: null }, attributes: ["id"] }); return row ? plain(row) : null; }
      catch (error) { return dbError(error); }
    },
    async list({ collectionId, taskId }) {
      try { return (await TaskDependency.findAll({ where: { collection_id: collectionId, task_id: taskId, archived_at: null }, order: [["id", "ASC"]] })).map(plain); }
      catch (error) { return dbError(error); }
    },
    async listBlockingEdges({ collectionId }) {
      try { return (await TaskDependency.findAll({ where: { collection_id: collectionId, dependency_type: "BLOCKS", archived_at: null }, attributes: ["task_id", "depends_on_task_id"] })).map(plain); }
      catch (error) { return dbError(error); }
    },
    async create({ collectionId, taskId, dependsOnTaskId, dependencyType, createdByUserId }) {
      try {
        const [row] = await TaskDependency.findOrCreate({
          where: { collection_id: collectionId, task_id: taskId, depends_on_task_id: dependsOnTaskId, dependency_type: dependencyType, archived_at: null },
          defaults: { collection_id: collectionId, task_id: taskId, depends_on_task_id: dependsOnTaskId, dependency_type: dependencyType, created_by_user_id: createdByUserId, created_at: timestamp(), archived_at: null },
        });
        return plain(row);
      } catch (error) { return dbError(error); }
    },
    async archive({ collectionId, taskId, dependencyId }) {
      try {
        const row = await TaskDependency.findOne({ where: { id: dependencyId, collection_id: collectionId, task_id: taskId, archived_at: null } });
        if (!row) return false;
        await row.update({ archived_at: timestamp() });
        return true;
      } catch (error) { return dbError(error); }
    },
  });
}
