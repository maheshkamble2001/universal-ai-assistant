function plain(row) { return row?.get ? row.get({plain:true}) : row; }
export function createSequelizeTaskActivityLogRepository({TaskActivityLog,Task}={}) {
  if(!TaskActivityLog||!Task) throw new TypeError("TaskActivityLog and Task models are required.");
  return Object.freeze({
    async findOwnedTask({taskId,collectionId,ownerUserId}) {
      const where={id:taskId,owner_user_id:ownerUserId,archived_at:null};
      if(collectionId!==null) where.collection_id=collectionId;
      const row=await Task.findOne({where,attributes:["id","collection_id","owner_user_id"]});
      return row?plain(row):null;
    },
    async list({taskId,limit}) {
      const rows=await TaskActivityLog.findAll({where:{task_id:taskId},order:[["occurred_at","DESC"],["id","DESC"]],limit});
      return rows.map(plain);
    },
    async create({taskId,collectionId,userId,eventType,note,locationName,occurredAt}) {
      const now=new Date().toISOString();
      const row=await TaskActivityLog.create({task_id:taskId,collection_id:collectionId,user_id:userId,event_type:eventType,note,location_name:locationName,occurred_at:occurredAt,created_at:now});
      return plain(row);
    },
  });
}
