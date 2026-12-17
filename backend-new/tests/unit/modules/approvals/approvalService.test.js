import test from "node:test";import assert from "node:assert/strict";import {createApprovalService} from "../../../../src/modules/approvals/application/approvalService.js";
function setup(){let row=null;const events=[];const repository={async create(v){row=v;events.push({eventType:"REQUEST_CREATED"});return v;},async getById(){return row;},async list({requesterId,isMasterAdmin}){const data=row&&(isMasterAdmin||row.requestedBy.id===String(requesterId))?[row]:[];return {data,total:data.length};},async listEvents(){return events;},async expireOverdue(){return 0;},async update({request,expectedStatus,eventType}){if(!row||row.status!==expectedStatus)return false;row=request;events.push({eventType});return true;}};return {service:createApprovalService({repository}),events};}
const input={requestType:"DEPLOY",target:{app:"api"},action:{type:"deploy"},plan:{release:"v1"},planVersion:1,riskLevel:"HIGH",requiredPermissions:["deploy.execute"]},user={userId:7,roleId:2,isMasterAdmin:false},admin={userId:1,roleId:1,isMasterAdmin:true};
test("submits request and restricts visibility to owner",async()=>{const {service}=setup(),r=await service.submit(input,user);assert.equal(r.status,"PENDING_APPROVAL");assert.equal((await service.list({actor:user})).total,1);await assert.rejects(service.get(r.requestId,{...user,userId:8}),{statusCode:403});});
test("only Master Admin can approve or reject",async()=>{const {service}=setup(),r=await service.submit(input,user);await assert.rejects(service.decide(r.requestId,{decision:"APPROVE"},user),{statusCode:403});assert.equal((await service.decide(r.requestId,{decision:"REJECT",reason:"Unsafe"},admin)).status,"REJECTED");});
test("execution authorization requires trusted internal actor",async()=>{const {service}=setup(),r=await service.submit(input,user);await service.decide(r.requestId,{decision:"APPROVE"},admin);const plan={requestType:r.requestType,target:r.target,action:r.action,plan:r.plan,planVersion:r.planVersion,riskLevel:r.riskLevel,requiredPermissions:r.requiredPermissions};await assert.rejects(service.authorizeExecution(r.requestId,plan,{type:"USER",id:7}),{statusCode:403});});
test("limits approval expiry to 24 hours",async()=>{const {service}=setup();await assert.rejects(service.submit({...input,expiresInMinutes:1441},user),{statusCode:400});});
test("Master Admin can mark resource collection requests done or cancelled",async()=>{const {service}=setup(),resourceInput={requestType:"RESOURCE_COLLECTION",target:{scope:"GLOBAL_RESOURCE_ECOSYSTEM",domain:"AI_PROVIDERS_AND_MODELS"},action:{operation:"COLLECT_RESOURCE",resourceName:"Example Provider",capability:"text-generation"},plan:{objective:"Reusable provider"},planVersion:1,riskLevel:"LOW",requiredPermissions:["resources.collect"]};const done=await service.submit(resourceInput,user);assert.equal((await service.updateResourceCollectionStatus(done.requestId,"DONE",admin)).status,"DONE");const cancelled=await service.submit(resourceInput,user);assert.equal((await service.updateResourceCollectionStatus(cancelled.requestId,"CANCELLED",admin)).status,"CANCELLED");});
test("resource collection status cannot be changed by a regular user or for another request type",async()=>{const {service}=setup(),r=await service.submit(input,user);await assert.rejects(service.updateResourceCollectionStatus(r.requestId,"DONE",admin),{statusCode:400});const collection=await service.submit({requestType:"RESOURCE_COLLECTION",target:{scope:"GLOBAL_RESOURCE_ECOSYSTEM"},action:{operation:"COLLECT_RESOURCE"},plan:{objective:"Collect"},planVersion:1,riskLevel:"LOW",requiredPermissions:["resources.collect"]},user);await assert.rejects(service.updateResourceCollectionStatus(collection.requestId,"DONE",user),{statusCode:403});});

test("resource collection requests cannot use generic approve or reject decisions",async()=>{const {service}=setup(),r=await service.submit({requestType:"RESOURCE_COLLECTION",target:{scope:"GLOBAL_RESOURCE_ECOSYSTEM"},action:{operation:"COLLECT_RESOURCE"},plan:{objective:"Collect"},planVersion:1,riskLevel:"LOW",requiredPermissions:["resources.collect"]},user);await assert.rejects(service.decide(r.requestId,{decision:"APPROVE"},admin),{statusCode:400});});

test("resource collection lifecycle records auditable PENDING to DONE/CANCELLED transitions",async()=>{
 const {service,events}=setup();
 const resourceInput={requestType:"RESOURCE_COLLECTION",target:{scope:"GLOBAL_RESOURCE_ECOSYSTEM",domain:"TOOLS_AND_INTEGRATIONS"},action:{operation:"COLLECT_RESOURCE",resourceName:"Browser tool",capability:"browser-automation"},plan:{objective:"Collect reusable browser tool"},planVersion:1,riskLevel:"LOW",requiredPermissions:["resources.collect"]};
 const done=await service.submit(resourceInput,user);
 assert.equal(done.status,"PENDING_APPROVAL");
 const completed=await service.updateResourceCollectionStatus(done.requestId,"DONE",admin);
 assert.equal(completed.status,"DONE");
 assert.equal(events.at(-1).eventType,"RESOURCE_COLLECTION_DONE");
 await assert.rejects(service.updateResourceCollectionStatus(done.requestId,"CANCELLED",admin),{statusCode:409});
 const cancelled=await service.submit(resourceInput,user);
 const cancelledResult=await service.updateResourceCollectionStatus(cancelled.requestId,"CANCELLED",admin);
 assert.equal(cancelledResult.status,"CANCELLED");
 assert.equal(events.at(-1).eventType,"RESOURCE_COLLECTION_CANCELLED");
 assert.equal(events.filter(event=>event.eventType==="REQUEST_CREATED").length,2);
});
test("resource collection lifecycle rejects PENDING as a transition and does not assign resources",async()=>{
 const {service}=setup();
 const resourceInput={requestType:"RESOURCE_COLLECTION",target:{scope:"GLOBAL_RESOURCE_ECOSYSTEM"},action:{operation:"COLLECT_RESOURCE",capability:"browser-automation"},plan:{objective:"Collect"},planVersion:1,riskLevel:"LOW",requiredPermissions:["resources.collect"]};
 const request=await service.submit(resourceInput,user);
 await assert.rejects(service.updateResourceCollectionStatus(request.requestId,"PENDING",admin),{statusCode:400});
 const done=await service.updateResourceCollectionStatus(request.requestId,"DONE",admin);
 assert.equal(done.status,"DONE");
 assert.equal(Object.hasOwn(done,"assignedTaskIds"),false);
});

test("Master Admin can defer a pending request without changing its status",async()=>{
 const {service,events}=setup();
 const request=await service.submit(input,user);
 const deferred=await service.defer(request.requestId,"Review after more evidence.",admin);
 assert.equal(deferred.status,"PENDING_APPROVAL");
 assert.equal(events.at(-1).eventType,"REQUEST_DEFERRED");
 await assert.rejects(service.defer(request.requestId,"",user),{statusCode:403});
});

test("Aether patch approval requires separately approved PASS evidence for every required command",async()=>{
 const rows=[];
 const repository={
  async create(value){rows.push(value);return value;},
  async getById(id){return rows.find(row=>row.requestId===id)||null;},
  async list({requestType}){const data=rows.filter(row=>!requestType||row.requestType===requestType);return {data,total:data.length};},
  async expireOverdue(){return 0;},
  async update({request,expectedStatus}){const index=rows.findIndex(row=>row.requestId===request.requestId&&row.status===expectedStatus);if(index<0)return false;rows[index]=request;return true;},
 };
 const service=createApprovalService({repository});
 const patch=await service.submit({
  requestType:"AETHER_PATCH_REVIEW",
  target:{id:"91",recommendationId:"ability-13-failure-rate",executionId:"333"},
  action:{type:"REVIEW_GENERATED_PATCH"},
  plan:{patchHash:"a".repeat(64),requiredTests:["npm test","npm run lint"]},
  planVersion:1,riskLevel:"MEDIUM",requiredPermissions:["TASK_EXECUTE"],
 },user);
 await assert.rejects(service.decide(patch.requestId,{decision:"APPROVE"},admin),{code:"AETHER_TEST_EVIDENCE_REQUIRED",statusCode:409});
 const evidence=await service.submit({
  requestType:"AETHER_TEST_EVIDENCE",
  target:{id:"91",recommendationId:"ability-13-failure-rate",executionId:"333"},
  action:{type:"REVIEW_TEST_EVIDENCE"},
  plan:{patchHash:"a".repeat(64),command:"npm test",outcome:"PASS"},
  planVersion:1,riskLevel:"MEDIUM",requiredPermissions:["TASK_EXECUTE"],
 },user);
 await service.decide(evidence.requestId,{decision:"APPROVE"},admin);
 await assert.rejects(service.decide(patch.requestId,{decision:"APPROVE"},admin),{code:"AETHER_TEST_EVIDENCE_REQUIRED",statusCode:409});
 const second=await service.submit({
  requestType:"AETHER_TEST_EVIDENCE",
  target:{id:"91",recommendationId:"ability-13-failure-rate",executionId:"333"},
  action:{type:"REVIEW_TEST_EVIDENCE"},
  plan:{patchHash:"a".repeat(64),command:"npm run lint",outcome:"PASS"},
  planVersion:1,riskLevel:"MEDIUM",requiredPermissions:["TASK_EXECUTE"],
 },user);
 await service.decide(second.requestId,{decision:"APPROVE"},admin);
 assert.equal((await service.decide(patch.requestId,{decision:"APPROVE"},admin)).status,"APPROVED");
});
