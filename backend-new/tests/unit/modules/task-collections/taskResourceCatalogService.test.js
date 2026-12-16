import test from "node:test";
import assert from "node:assert/strict";
import { createTaskResourceCatalogService } from "../../../../src/modules/task-collections/application/taskResourceCatalogService.js";

function setup(){
 const rows=[];
 const TaskResource={
  async findAll({where}){return rows.filter(r=>r.owner_user_id===where.owner_user_id&&r.archived_at===null&&(where.resource_type===undefined||r.resource_type===where.resource_type)&&(where.status==="ALL"||r.status===where.status));},
  async findOne({where}){return rows.find(r=>Object.entries(where).every(([k,v])=>r[k]===v))||null;},
  async create(input){const row={id:rows.length+1,...input,async update(patch){Object.assign(this,patch);}};rows.push(row);return row;}
 };
 return {service:createTaskResourceCatalogService({TaskResource}),rows};
}
test("creates reusable resources with owner scope and capability metadata",async()=>{
 const {service}=setup();
 const item=await service.create({ownerUserId:7,input:{resourceType:"TOOL",resourceKey:"github-cli",displayName:"GitHub CLI",capabilities:["repo.read","issue.create"]}});
 assert.equal(item.owner_user_id,7);assert.equal(item.resource_type,"TOOL");assert.deepEqual(item.capabilities_json,["repo.read","issue.create"]);
});
test("rejects duplicate resource keys within the same owner and category",async()=>{
 const {service}=setup();const input={resourceType:"LIBRARY",resourceKey:"react",displayName:"React"};
 await service.create({ownerUserId:7,input});
 await assert.rejects(service.create({ownerUserId:7,input}),e=>e.code==="RESOURCE_ALREADY_EXISTS"&&e.statusCode===409);
});
test("does not expose another user's resource in update or archive",async()=>{
 const {service}=setup();const item=await service.create({ownerUserId:7,input:{resourceType:"API",resourceKey:"maps",displayName:"Maps API"}});
 await assert.rejects(service.update({ownerUserId:8,resourceId:item.id,input:{displayName:"Other"}}),e=>e.code==="RESOURCE_NOT_FOUND");
 await assert.rejects(service.archive({ownerUserId:8,resourceId:item.id}),e=>e.code==="RESOURCE_NOT_FOUND");
});
test("updates and archives resources without hard deleting them",async()=>{
 const {service,rows}=setup();const item=await service.create({ownerUserId:7,input:{resourceType:"ENVIRONMENT",resourceKey:"dev",displayName:"Development"}});
 const updated=await service.update({ownerUserId:7,resourceId:item.id,input:{status:"DISABLED"}});
 assert.equal(updated.status,"DISABLED");
 const archived=await service.archive({ownerUserId:7,resourceId:item.id});
 assert.equal(archived.status,"ARCHIVED");assert.ok(archived.archived_at);assert.equal(rows.length,1);
});
