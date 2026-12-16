function plain(row) { return row?.get ? row.get({ plain: true }) : row; }
function timestamp() { return new Date().toISOString(); }
export function createSequelizeTaskContextRepository({ TaskContext, Task } = {}) {
 if (!TaskContext || !Task) throw new TypeError("TaskContext and Task models are required.");
 return Object.freeze({
  async findOwnedTask({taskId,collectionId,ownerUserId}) {
   const row=await Task.findOne({where:{id:taskId,collection_id:collectionId??null,owner_user_id:ownerUserId,archived_at:null},attributes:["id","collection_id","owner_user_id"]});
   return row?plain(row):null;
  },
  async find({taskId}) { const row=await TaskContext.findOne({where:{task_id:taskId}}); return row?plain(row):null; },
  async save({collectionId,taskId,values}) {
   const now=timestamp(), data={collection_id:collectionId??null,task_id:taskId,purpose:values.purpose,method:values.method,planned_start_at:values.plannedStartAt,planned_end_at:values.plannedEndAt,timezone:values.timezone,location_type:values.locationType,location_name:values.locationName,location_address:values.locationAddress,recurrence:values.recurrence,custom_recurrence:values.customRecurrence,estimated_duration_minutes:values.estimatedDurationMinutes,updated_at:now};
   const [row,created]=await TaskContext.findOrCreate({where:{task_id:taskId},defaults:{...data,created_at:now}});
   if(!created) await row.update(data);
   return plain(row);
  },
  async remove({taskId}) { const row=await TaskContext.findOne({where:{task_id:taskId}}); if(!row)return false; await row.destroy(); return true; },
 });
}
