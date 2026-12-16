import { Router } from "express";
function sendError(res,error){const status=Number(error?.statusCode)||500;return res.status(status).json({success:false,code:error?.code||"TASK_RESOURCE_CATALOG_FAILED",message:status<500?error.message:"Task resource catalog request failed."});}
export function createTaskResourceCatalogRouter({service}={}){
 if(!service)throw new TypeError("Task resource catalog service is required.");
 const router=Router();
 router.get("/",async(req,res)=>{try{return res.json({success:true,data:await service.list({ownerUserId:req.auth?.userId,resourceType:req.query.type,status:req.query.status||"ACTIVE",search:req.query.search||""})});}catch(e){return sendError(res,e);}});
 router.post("/",async(req,res)=>{try{return res.status(201).json({success:true,data:await service.create({ownerUserId:req.auth?.userId,input:req.body||{}})});}catch(e){return sendError(res,e);}});
 router.patch("/:resourceId",async(req,res)=>{try{return res.json({success:true,data:await service.update({ownerUserId:req.auth?.userId,resourceId:req.params.resourceId,input:req.body||{}})});}catch(e){return sendError(res,e);}});
 router.delete("/:resourceId",async(req,res)=>{try{return res.json({success:true,data:await service.archive({ownerUserId:req.auth?.userId,resourceId:req.params.resourceId})});}catch(e){return sendError(res,e);}});
 return router;
}
