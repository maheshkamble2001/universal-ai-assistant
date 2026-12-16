function plain(row){return row?.get?row.get({plain:true}):row;}
export function createSequelizeTaskHierarchyRepository({Task}={}) {
 if(!Task) throw new TypeError("Task model is required.");
 return Object.freeze({
  async findOwnedTask({taskId,collectionId,ownerUserId}) {
   const where={id:taskId,owner_user_id:ownerUserId,archived_at:null};
   if(collectionId!==null) where.collection_id=collectionId;
   const row=await Task.findOne({where,attributes:["id","title","status","parent_task_id"]});
   return row?plain(row):null;
  },
  async listActiveChildren({parentTaskId,collectionId,ownerUserId}) {
   const where={parent_task_id:parentTaskId,owner_user_id:ownerUserId,archived_at:null};
   if(collectionId!==null) where.collection_id=collectionId;
   const rows=await Task.findAll({where,attributes:["id","title","description","status","priority","due_at","parent_task_id","updated_at"],order:[["created_at","ASC"],["id","ASC"]]});
   return rows.map(plain);
  }
 });
}
