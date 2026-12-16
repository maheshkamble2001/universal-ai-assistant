export function createTaskHierarchyController({service}={}) {
 if(!service) throw new TypeError("Task hierarchy service is required.");
 return Object.freeze({async get(req,res){
  try{return res.status(200).json({success:true,data:await service.get({taskId:req.params.taskId,collectionId:req.params.collectionId||null,ownerUserId:req.auth?.userId})});}
  catch(error){const status=Number(error?.statusCode)||500;return res.status(status).json({success:false,code:error?.code||"INTERNAL_ERROR",message:status<500?error.message:"Unable to load task hierarchy."});}
 }});
}
