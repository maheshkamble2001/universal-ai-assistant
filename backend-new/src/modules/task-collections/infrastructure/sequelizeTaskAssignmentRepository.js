function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function timestamp() { return new Date().toISOString(); }
function dbError(error) {
  const code = error?.original?.code || error?.parent?.code;
  if (code === "42P01") throw Object.assign(new Error("Task assignment schema is not installed. Apply task_relationships_and_lifecycle.sql."), { code: "TASK_ASSIGNMENT_SCHEMA_NOT_READY", statusCode: 503 });
  throw error;
}
export function createSequelizeTaskAssignmentRepository({ TaskCollection, Task, TaskAssignment } = {}) {
  if (!TaskCollection || !Task || !TaskAssignment) throw new TypeError("Task assignment models are required.");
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
      try { return (await TaskAssignment.findAll({ where: { collection_id: collectionId, task_id: taskId, archived_at: null }, order: [["assigned_at", "DESC"], ["id", "DESC"]] })).map(plain); }
      catch (error) { return dbError(error); }
    },
    async create({ collectionId, taskId, assigneeUserId, assignmentRole, assignedByUserId }) {
      try {
        const [row] = await TaskAssignment.findOrCreate({
          where: { collection_id: collectionId, task_id: taskId, assignee_user_id: assigneeUserId, assignment_role: assignmentRole, archived_at: null },
          defaults: { collection_id: collectionId, task_id: taskId, assignee_user_id: assigneeUserId, assignment_role: assignmentRole, assigned_by_user_id: assignedByUserId, assigned_at: timestamp(), accepted_at: null, completed_at: null, status: "ACTIVE", archived_at: null },
        });
        return plain(row);
      } catch (error) { return dbError(error); }
    },
    async archive({ collectionId, taskId, assignmentId }) {
      try {
        const row = await TaskAssignment.findOne({ where: { id: assignmentId, collection_id: collectionId, task_id: taskId, archived_at: null } });
        if (!row) return false;
        await row.update({ archived_at: timestamp(), status: "REMOVED" });
        return true;
      } catch (error) { return dbError(error); }
    },
  });
}
