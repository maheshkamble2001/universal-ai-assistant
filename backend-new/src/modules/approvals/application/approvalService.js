import {randomUUID} from "node:crypto";
import {ApprovalDomainError,createApprovalRequest,decideApproval,authorizeApprovedPlan,startApprovedExecution,finishApprovedExecution} from "../domain/approvalLifecycle.js";
import {requireMasterAdmin} from "../../authorization/domain/rolePolicy.js";
function fail(message,code,statusCode){throw Object.assign(new Error(message),{code,statusCode});}
function translate(error){if(!(error instanceof ApprovalDomainError))throw error;if(error.code==="MASTER_ADMIN_REQUIRED")fail(error.message,"FORBIDDEN",403);if(["INVALID_APPROVAL_STATE","APPROVAL_EXPIRED","APPROVAL_REQUIRED","EXECUTION_NOT_AUTHORIZED","INVALID_EXECUTION_STATE"].includes(error.code))fail(error.message,"CONFLICT",409);fail(error.message,error.code,400);}
function isAdmin(actor){return requireMasterAdmin(actor);}
function requireInternalActor(actor){if(!actor||!["SYSTEM_SERVICE","DEVICE_AGENT"].includes(actor.type)||(typeof actor.id!=="string"&&typeof actor.id!=="number")||!String(actor.id).trim())fail("A trusted internal execution actor is required.","FORBIDDEN",403);return {type:actor.type,id:String(actor.id)};}
const MAX_EXPIRY_MINUTES=1440,DEFAULT_EXPIRY_MINUTES=60,MAX_PAGE_SIZE=100;
export function createApprovalService({repository}={}){if(!repository)throw new TypeError("An approval repository is required.");
 async function getOwned(requestId,actor){await repository.expireOverdue();const request=await repository.getById(requestId);if(!request)fail("Approval request not found.","NOT_FOUND",404);if(!isAdmin(actor)&&request.requestedBy.id!==String(actor.userId))fail("You cannot access this approval request.","FORBIDDEN",403);return request;}
 return Object.freeze({
  async submit(input,actor){if(!actor||!Number.isSafeInteger(Number(actor.userId)))fail("Authentication is required.","UNAUTHENTICATED",401);const minutes=input.expiresInMinutes??DEFAULT_EXPIRY_MINUTES;if(!Number.isSafeInteger(minutes)||minutes<1||minutes>MAX_EXPIRY_MINUTES)fail("expiresInMinutes must be an integer between 1 and 1440.","VALIDATION_ERROR",400);const createdAt=new Date(),expiresAt=new Date(createdAt.getTime()+minutes*60000);try{return await repository.create(createApprovalRequest({requestId:randomUUID(),requestType:input.requestType,requestedBy:{type:"USER",id:String(actor.userId)},target:input.target,action:input.action,plan:input.plan,planVersion:input.planVersion,riskLevel:input.riskLevel,requiredPermissions:input.requiredPermissions,createdAt,expiresAt}));}catch(error){translate(error);}},
  async list({actor,status,requestType,page=1,limit=20}){if(!actor)fail("Authentication is required.","UNAUTHENTICATED",401);await repository.expireOverdue();if(!Number.isSafeInteger(page)||page<1)fail("page must be a positive integer.","VALIDATION_ERROR",400);if(!Number.isSafeInteger(limit)||limit<1||limit>MAX_PAGE_SIZE)fail("limit must be between 1 and 100.","VALIDATION_ERROR",400);const result=await repository.list({requesterId:actor.userId,isMasterAdmin:isAdmin(actor),status,requestType,limit,offset:(page-1)*limit});return {...result,pagination:{page,limit,total:result.total,totalPages:Math.ceil(result.total/limit)}};},
  async get(requestId,actor){return getOwned(requestId,actor);},
  async events(requestId,actor){const request=await getOwned(requestId,actor);return repository.listEvents(request.requestId);},
  async decide(requestId,input,actor){if(!isAdmin(actor))fail("Master Admin privileges are required.","FORBIDDEN",403);await repository.expireOverdue();const current=await repository.getById(requestId);if(!current)fail("Approval request not found.","NOT_FOUND",404);if(current.requestType==="RESOURCE_COLLECTION")fail("Resource collection requests must be marked DONE or CANCELLED.","INVALID_REQUEST_TYPE",400);
   if(current.requestType==="AETHER_PATCH_REVIEW"&&input.decision==="APPROVE"){
    const requiredTests=Array.isArray(current.plan?.requiredTests)?current.plan.requiredTests:[];
    if(!requiredTests.length)fail("Patch approval requires at least one approved test command in its scope.","AETHER_TEST_EVIDENCE_REQUIRED",409);
    const evidenceResult=await repository.list({requesterId:current.requestedBy.id,isMasterAdmin:true,requestType:"AETHER_TEST_EVIDENCE",limit:100,offset:0});
    const evidence=evidenceResult.data||[];
    const missing=requiredTests.filter(command=>!evidence.some(item=>
      item.status==="APPROVED"
      && item.target?.id===current.target?.id
      && item.target?.recommendationId===current.target?.recommendationId
      && String(item.target?.executionId)===String(current.target?.executionId)
      && item.plan?.patchHash===current.plan?.patchHash
      && item.plan?.command===command
      && item.plan?.outcome==="PASS"
    ));
    if(missing.length)fail("Patch approval is blocked. Approve PASS test evidence for every required command: "+missing.join(", "),"AETHER_TEST_EVIDENCE_REQUIRED",409);
   }
   try{const updated=decideApproval(current,{approver:{id:actor.userId,isMasterAdmin:true},decision:input.decision,reason:input.reason??"",decidedAt:new Date()});const saved=await repository.update({request:updated,expectedStatus:"PENDING_APPROVAL",eventType:input.decision==="APPROVE"?"REQUEST_APPROVED":"REQUEST_REJECTED",actorType:"MASTER_ADMIN",actorId:actor.userId,details:{reason:updated.decision.reason,planHash:current.planHash},occurredAt:updated.decision.decidedAt});if(!saved)fail("Approval request was already changed. Refresh and try again.","CONFLICT",409);return repository.getById(requestId);}catch(error){translate(error);}},
  async defer(requestId,reason="",actor){
   if(!isAdmin(actor))fail("Master Admin privileges are required.","FORBIDDEN",403);
   if(typeof reason!=="string"||reason.length>2000)fail("reason must be a string of at most 2000 characters.","VALIDATION_ERROR",400);
   await repository.expireOverdue();
   const current=await repository.getById(requestId);
   if(!current)fail("Approval request not found.","NOT_FOUND",404);
   if(current.status!=="PENDING_APPROVAL")fail("Only pending requests can be deferred.","CONFLICT",409);
   const saved=await repository.update({request:current,expectedStatus:"PENDING_APPROVAL",eventType:"REQUEST_DEFERRED",actorType:"MASTER_ADMIN",actorId:actor.userId,details:{reason:reason.trim()},occurredAt:new Date().toISOString()});
   if(!saved)fail("Approval request was already changed. Refresh and try again.","CONFLICT",409);
   return repository.getById(requestId);
  },
  async updateResourceCollectionStatus(requestId,status,actor){if(!isAdmin(actor))fail("Master Admin privileges are required.","FORBIDDEN",403);if(!["DONE","CANCELLED"].includes(status))fail("status must be DONE or CANCELLED.","VALIDATION_ERROR",400);await repository.expireOverdue();const current=await repository.getById(requestId);if(!current)fail("Approval request not found.","NOT_FOUND",404);if(current.requestType!=="RESOURCE_COLLECTION")fail("This action is only available for resource collection requests.","INVALID_REQUEST_TYPE",400);if(current.status!=="PENDING_APPROVAL")fail("Only pending resource collection requests can be updated.","CONFLICT",409);const updated={...current,status};const saved=await repository.update({request:updated,expectedStatus:"PENDING_APPROVAL",eventType:status==="DONE"?"RESOURCE_COLLECTION_DONE":"RESOURCE_COLLECTION_CANCELLED",actorType:"MASTER_ADMIN",actorId:actor.userId,details:{status},occurredAt:new Date().toISOString()});if(!saved)fail("Resource collection request was already changed. Refresh and try again.","CONFLICT",409);return repository.getById(requestId);},
  async authorizeExecution(requestId,proposedPlan,actor){const who=requireInternalActor(actor),current=await repository.getById(requestId);if(!current)fail("Approval request not found.","NOT_FOUND",404);try{const updated=authorizeApprovedPlan(current,proposedPlan,new Date()),invalid=updated.status==="INVALIDATED",expired=updated.status==="EXPIRED";const saved=await repository.update({request:updated,expectedStatus:"APPROVED",eventType:invalid?"APPROVAL_INVALIDATED":expired?"REQUEST_EXPIRED":"EXECUTION_AUTHORIZED",actorType:who.type,actorId:who.id,details:{suppliedPlanHash:invalid?undefined:updated.execution?.planHash},occurredAt:invalid?updated.invalidatedAt:expired?updated.expiredAt:updated.execution.authorizedAt});if(!saved)fail("Approval request changed before execution authorization.","CONFLICT",409);if(invalid)fail("Approval was invalidated because the proposed plan changed.","CONFLICT",409);if(expired)fail("Approval request has expired.","CONFLICT",409);return repository.getById(requestId);}catch(error){translate(error);}},
  async startExecution(requestId,actor){const who=requireInternalActor(actor),current=await repository.getById(requestId);if(!current)fail("Approval request not found.","NOT_FOUND",404);try{const updated=startApprovedExecution(current,new Date());if(!await repository.update({request:updated,expectedStatus:"EXECUTION_AUTHORIZED",eventType:"EXECUTION_STARTED",actorType:who.type,actorId:who.id,occurredAt:updated.execution.startedAt}))fail("Approval execution state changed before it could start.","CONFLICT",409);return repository.getById(requestId);}catch(error){translate(error);}},
  async completeExecution(requestId,outcome,actor){const who=requireInternalActor(actor),current=await repository.getById(requestId);if(!current)fail("Approval request not found.","NOT_FOUND",404);try{const updated=finishApprovedExecution(current,outcome,new Date());if(!await repository.update({request:updated,expectedStatus:"EXECUTING",eventType:"EXECUTION_"+outcome,actorType:who.type,actorId:who.id,occurredAt:updated.execution.completedAt}))fail("Approval execution state changed before completion.","CONFLICT",409);return repository.getById(requestId);}catch(error){translate(error);}}
 });
}