function respond(res,error) { const status=Number(error?.statusCode)||500; return res.status(status).json({success:false,code:error?.code||"INTERNAL_ERROR",message:status<500?error.message:"Unable to process task activity."}); }
export function createTaskActivityLogController({service}={}) {
  if(!service) throw new TypeError("Task activity service is required.");
  const args=req=>({collectionId:req.params.collectionId||null,taskId:req.params.taskId,ownerUserId:req.auth?.userId});
  return Object.freeze({
    async list(req,res) { try { return res.status(200).json({success:true,data:await service.list({...args(req),limit:req.query.limit})}); } catch(error) { return respond(res,error); } },
    async create(req,res) { try { return res.status(201).json({success:true,message:"Task activity recorded.",data:await service.create({...args(req),input:req.body})}); } catch(error) { return respond(res,error); } },
  });
}
