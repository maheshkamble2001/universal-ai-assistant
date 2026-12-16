function plain(row){return row?.get?row.get({plain:true}):row;}
export function createSequelizeTaskTimelineRepository({Task,TaskStatusHistory,TaskActivityLog}={}){
 if(!Task||!TaskStatusHistory||!TaskActivityLog)throw new TypeError("Task, TaskStatusHistory and TaskActivityLog models are required.");
 return Object.freeze({
  async findOwnedTask({taskId,collectionId,ownerUserId}){
   const where={id:taskId,owner_user_id:ownerUserId,archived_at:null};
   if(collectionId!==null)where.collection_id=collectionId;
   const row=await Task.findOne({where,attributes:["id","title","status"]});return row?plain(row):null;
  },
  async listStatusHistory({taskId}){const rows=await TaskStatusHistory.findAll({where:{task_id:taskId},order:[["changed_at","ASC"],["id","ASC"]]});return rows.map(plain);},
  async listActivity({taskId}){const rows=await TaskActivityLog.findAll({where:{task_id:taskId},order:[["occurred_at","ASC"],["id","ASC"]]});return rows.map(plain);},
 });
}
