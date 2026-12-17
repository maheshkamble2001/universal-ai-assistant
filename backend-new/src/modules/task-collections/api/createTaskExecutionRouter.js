import { Router } from "express";
function sendError(res,error) { const status=Number(error?.statusCode)||500; const body={success:false,code:error?.code||"TASK_EXECUTION_FAILED",message:status<500?error.message:"Task execution request failed."}; if(error?.clarificationQuestion)body.clarificationQuestion=error.clarificationQuestion; if(error?.taskUnderstanding)body.taskUnderstanding=error.taskUnderstanding; return res.status(status).json(body); }
export function createTaskExecutionRouter({service,patchReviewService=null}={}) {
  if(!service)throw new TypeError("Task execution service is required.");
  const router=Router();
  if(patchReviewService){
    router.post("/aether/implementations/:taskId/patch-review",async(req,res)=>{try{return res.json({success:true,data:await patchReviewService.review({taskId:req.params.taskId,recommendationId:req.body?.recommendationId,executionId:req.body?.executionId},req.auth)});}catch(e){return sendError(res,e);}});
  }
  router.get("/execution-prompts",async(req,res)=>{try{return res.json({success:true,data:await service.listPrompts({ownerUserId:req.auth?.userId,status:req.query.status||"ACTIVE"})});}catch(e){return sendError(res,e);}});
  router.post("/execution-prompts",async(req,res)=>{try{return res.status(201).json({success:true,data:await service.createPrompt({ownerUserId:req.auth?.userId,input:req.body||{}})});}catch(e){return sendError(res,e);}});
  router.patch("/execution-prompts/:promptId",async(req,res)=>{try{return res.json({success:true,data:await service.updatePrompt({ownerUserId:req.auth?.userId,promptId:req.params.promptId,input:req.body||{}})});}catch(e){return sendError(res,e);}});
  router.delete("/execution-prompts/:promptId",async(req,res)=>{try{return res.json({success:true,data:await service.archivePrompt({ownerUserId:req.auth?.userId,promptId:req.params.promptId})});}catch(e){return sendError(res,e);}});
  router.get("/tasks/:taskId/resource-execution-plan",async(req,res)=>{try{return res.json({success:true,data:await service.getResourceExecutionPlan({ownerUserId:req.auth?.userId,taskId:req.params.taskId})});}catch(e){return sendError(res,e);}});
  router.get("/tasks/:taskId/execution-readiness",async(req,res)=>{try{return res.json({success:true,data:await service.getReadiness({ownerUserId:req.auth?.userId,taskId:req.params.taskId})});}catch(e){return sendError(res,e);}});
  router.post("/tasks/:taskId/execute",async(req,res)=>{try{return res.status(200).json({success:true,data:await service.execute({ownerUserId:req.auth?.userId,taskId:req.params.taskId,promptId:req.body?.promptId,additionalInstructions:req.body?.additionalInstructions,userPreferences:req.body?.userPreferences,abilityInputs:req.body?.abilityInputs,responseLanguage:req.body?.responseLanguage,requestId:req.requestId||null})});}catch(e){return sendError(res,e);}});
  router.get("/execution-history",async(req,res)=>{try{const result=await service.listHistory({ownerUserId:req.auth?.userId,taskId:req.query.taskId,status:req.query.status,page:req.query.page,limit:req.query.limit});return res.json({success:true,data:result.rows,pagination:result.pagination});}catch(e){return sendError(res,e);}});
  router.get("/execution-history/:executionId",async(req,res)=>{try{return res.json({success:true,data:await service.getHistory({ownerUserId:req.auth?.userId,executionId:req.params.executionId})});}catch(e){return sendError(res,e);}});
  router.post("/execution-history/:executionId/retry",async(req,res)=>{try{return res.status(201).json({success:true,data:await service.retryExecution({ownerUserId:req.auth?.userId,executionId:req.params.executionId,requestId:req.requestId||null})});}catch(e){return sendError(res,e);}});
  router.get("/tasks/:taskId/execution-history",async(req,res)=>{try{const result=await service.listHistory({ownerUserId:req.auth?.userId,taskId:req.params.taskId,page:req.query.page,limit:req.query.limit});return res.json({success:true,data:result.rows,pagination:result.pagination});}catch(e){return sendError(res,e);}});
  return router;
}
