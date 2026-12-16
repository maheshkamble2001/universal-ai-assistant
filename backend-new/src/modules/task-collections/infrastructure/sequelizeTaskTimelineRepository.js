function plain(row){return row?.get?row.get({plain:true}):row;}
export function createSequelizeTaskTimelineRepository({Task,TaskStatusHistory,TaskActivityLog,TaskExecutionHistory=null}={}){
 if(!Task||!TaskStatusHistory||!TaskActivityLog)throw new TypeError("Task, TaskStatusHistory and TaskActivityLog models are required.");
 return Object.freeze({
  async findOwnedTask({taskId,collectionId,ownerUserId}){
   const where={id:taskId,owner_user_id:ownerUserId};
   if(collectionId!==null)where.collection_id=collectionId;
   const row=await Task.findOne({where,attributes:["id","title","status"]});return row?plain(row):null;
  },
  async listStatusHistory({taskId}){const rows=await TaskStatusHistory.findAll({where:{task_id:taskId},order:[["changed_at","ASC"],["id","ASC"]]});return rows.map(plain);},
  async listActivity({taskId}){const rows=await TaskActivityLog.findAll({where:{task_id:taskId},order:[["occurred_at","ASC"],["id","ASC"]]});return rows.map(plain);},
  async listExecutions({taskId}){if(!TaskExecutionHistory)return [];const rows=await TaskExecutionHistory.findAll({where:{task_id:taskId},order:[["created_at","ASC"],["id","ASC"]],attributes:["id","status","provider","model","result_text","error_code","error_message","input_snapshot","started_at","completed_at","created_at"]});return rows.map(plain);},
 });
}
