function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function timestamp() { return new Date().toISOString(); }

export function createSequelizeTaskContextRepository({ TaskContext } = {}) {
  if (!TaskContext) throw new TypeError("TaskContext model is required.");
  return Object.freeze({
    async createForTask({ collectionId, taskId, values }) {
      const now = timestamp();
      const row = await TaskContext.create({
        collection_id: collectionId,
        task_id: taskId,
        purpose: values.purpose,
        method: values.method,
        planned_start_at: values.plannedStartAt,
        planned_end_at: values.plannedEndAt,
        timezone: values.timezone,
        location_type: values.locationType,
        location_name: values.locationName,
        location_address: values.locationAddress,
        recurrence: values.recurrence,
        custom_recurrence: values.customRecurrence,
        estimated_duration_minutes: values.estimatedDurationMinutes,
        created_at: now,
        updated_at: now,
      });
      return plain(row);
    },
  });
}
