import { Op } from "sequelize";

function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function timestamp() { return new Date().toISOString(); }

async function runDatabaseOperation(operation) {
  try { return await operation(); }
  catch (error) {
    const code = error?.original?.code || error?.parent?.code;
    if (code === "42P01") throw Object.assign(new Error("Task tag assignment schema is not installed. Apply task_tag_assignments.sql to Supabase."), { code: "TASK_TAG_ASSIGNMENTS_SCHEMA_NOT_READY", statusCode: 503 });
    throw error;
  }
}

export function createSequelizeTaskTagAssignmentRepository({ TaskCollection, Task, TaskTag, TaskTagAssignment } = {}) {
  if (!TaskCollection || !Task || !TaskTag || !TaskTagAssignment) throw new TypeError("Task collection, task, tag and assignment models are required.");

  return Object.freeze({
    async findOwnedCollection({ collectionId, ownerUserId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskCollection.findOne({ where: { id: collectionId, owner_user_id: ownerUserId, status: "ACTIVE" }, attributes: ["id"] });
        return row ? plain(row) : null;
      });
    },
    async findOwnedTask({ collectionId, ownerUserId, taskId }) {
      return runDatabaseOperation(async () => {
        const row = await Task.findOne({ where: { id: taskId, collection_id: collectionId, owner_user_id: ownerUserId, archived_at: null }, attributes: ["id", "collection_id"] });
        return row ? plain(row) : null;
      });
    },
    async findActiveTag({ collectionId, tagId }) {
      return runDatabaseOperation(async () => {
        const row = await TaskTag.findOne({ where: { id: tagId, collection_id: collectionId, archived_at: null }, attributes: ["id", "collection_id"] });
        return row ? plain(row) : null;
      });
    },
    async listTaskTags({ collectionId, taskId }) {
      return runDatabaseOperation(async () => {
        const assignments = await TaskTagAssignment.findAll({ where: { collection_id: collectionId, task_id: taskId }, attributes: ["tag_id"], order: [["tag_id", "ASC"]] });
        const ids = assignments.map(row => Number(plain(row).tag_id));
        if (!ids.length) return [];
        const tags = await TaskTag.findAll({ where: { id: { [Op.in]: ids }, collection_id: collectionId, archived_at: null }, order: [["name", "ASC"], ["id", "ASC"]] });
        return tags.map(plain);
      });
    },
    async assign({ collectionId, taskId, tagId, assignedByUserId }) {
      return runDatabaseOperation(async () => {
        const [row] = await TaskTagAssignment.findOrCreate({
          where: { task_id: taskId, tag_id: tagId },
          defaults: { collection_id: collectionId, task_id: taskId, tag_id: tagId, assigned_by_user_id: assignedByUserId, created_at: timestamp() },
        });
        return plain(row);
      });
    },
    async unassign({ collectionId, taskId, tagId }) {
      return runDatabaseOperation(async () => {
        const count = await TaskTagAssignment.destroy({ where: { collection_id: collectionId, task_id: taskId, tag_id: tagId } });
        return count > 0;
      });
    },
  });
}
