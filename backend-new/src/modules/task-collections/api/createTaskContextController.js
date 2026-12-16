function respond(res,error){const status=Number(error?.statusCode)||500;return res.status(status).json({success:false,code:error?.code||"INTERNAL_ERROR",message:status<500?error.message:"Unable to process task context."});}
export function createTaskContextController({service}={}) {
 if(!service) throw new TypeError("Task context service is required.");
 const args=req=>({collectionId:req.params.collectionId||null,taskId:req.params.taskId,ownerUserId:req.auth?.userId});
 return Object.freeze({
  async get(req,res){try{return res.status(200).json({success:true,data:await service.get(args(req))});}catch(e){return respond(res,e);}},
  async save(req,res){try{return res.status(200).json({success:true,message:"Task context saved.",data:await service.save({...args(req),input:req.body})});}catch(e){return respond(res,e);}},
  async remove(req,res){try{return res.status(200).json({success:true,message:"Task context removed.",data:await service.remove(args(req))});}catch(e){return respond(res,e);}},
 });
}
