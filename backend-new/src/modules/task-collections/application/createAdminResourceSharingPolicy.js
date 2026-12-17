function plain(row) { return row?.toJSON ? row.toJSON() : row; }

function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Resolves explicitly published resources owned by an active Master Admin.
 * Sharing metadata lives in the existing task_resources.configuration_json;
 * no schema or table is added.
 */
export function createAdminResourceSharingPolicy({ TaskResource, User } = {}) {
  if (!TaskResource || !User) throw new TypeError("TaskResource and User models are required.");

  return Object.freeze({
    async resolveForTask({ resourceId, resourceType, taskOwnerUserId } = {}) {
      const id = positiveId(resourceId);
      const taskOwner = positiveId(taskOwnerUserId);
      const type = String(resourceType || "").trim().toUpperCase();
      if (!id || !taskOwner || !type) return null;

      const [admins, row] = await Promise.all([
        User.findAll({
          where: { role_id: 1, is_master_admin: 1, is_active: 1 },
          attributes: ["id"],
          raw: true,
        }),
        TaskResource.findOne({
          where: { id, resource_type: type, status: "ACTIVE", archived_at: null },
        }),
      ]);
      if (!row) return null;
      const resource = plain(row);
      if (resource.status !== "ACTIVE" || resource.archived_at != null || String(resource.resource_type || "").toUpperCase() !== type) return null;
      const adminIds = new Set((admins || []).map((item) => positiveId(item.id)).filter(Boolean));
      const ownerId = positiveId(resource.owner_user_id);
      const sharing = resource.configuration_json?.aetherSharing;
      if (!ownerId || ownerId === taskOwner || !adminIds.has(ownerId)) return null;
      if (sharing?.enabled !== true || sharing?.audience !== "ALL_TASK_OWNERS") return null;
      return Object.freeze({ resource, source: "ADMIN" });
    },
  });
}
