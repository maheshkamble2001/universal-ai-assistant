import test from "node:test";
import assert from "node:assert/strict";
import { createTaskActivityLogService } from "../../../../src/modules/task-collections/application/taskActivityLogService.js";

function setup(overrides={}) {
  const calls=[];
  const repository={
    async findOwnedTask(args){calls.push(["owned",args]);return {id:args.taskId};},
    async list(args){calls.push(["list",args]);return [];},
    async create(args){calls.push(["create",args]);return {id:1,event_type:args.eventType,...args};},
    ...overrides,
  };
  return {service:createTaskActivityLogService({repository}),calls};
}
test("activity log records append-only events for independent tasks",async()=>{
  const {service,calls}=setup();
  const result=await service.create({taskId:12,ownerUserId:7,input:{eventType:"STARTED"}});
  assert.equal(result.event_type,"STARTED");
  assert.equal(calls.find(([key])=>key==="owned")[1].collectionId,null);
  assert.equal(calls.find(([key])=>key==="create")[1].collectionId,null);
});
test("activity log requires ownership and valid event types",async()=>{
  const missing=setup({async findOwnedTask(){return null;}});
  await assert.rejects(missing.service.list({taskId:12,ownerUserId:7}),error=>error.code==="TASK_NOT_FOUND");
  const invalid=setup();
  await assert.rejects(invalid.service.create({taskId:12,ownerUserId:7,input:{eventType:"DELETE"}}),error=>error.code==="INVALID_ACTIVITY_EVENT");
});
test("NOTE and LOCATION_CHANGED events require their details",async()=>{
  const {service,calls}=setup();
  await assert.rejects(service.create({taskId:12,ownerUserId:7,input:{eventType:"NOTE"}}),error=>error.code==="NOTE_REQUIRED");
  await assert.rejects(service.create({taskId:12,ownerUserId:7,input:{eventType:"LOCATION_CHANGED"}}),error=>error.code==="LOCATION_REQUIRED");
  assert.equal(calls.some(([key])=>key==="create"),false);
});
