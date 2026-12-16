import test from "node:test";
import assert from "node:assert/strict";
import { createTaskContextService } from "../../../../src/modules/task-collections/application/taskContextService.js";

function setup(overrides={}) {
 const calls=[];
 const repository={
  async findOwnedTask(args){calls.push(["owned",args]);return {id:args.taskId};},
  async find(args){calls.push(["find",args]);return {task_id:args.taskId,purpose:"Focus"};},
  async save(args){calls.push(["save",args]);return {task_id:args.taskId,...args.values};},
  async remove(args){calls.push(["remove",args]);return true;},
  ...overrides,
 };
 return {service:createTaskContextService({repository}),calls};
}
test("task context can be read and saved for independent tasks",async()=>{
 const {service,calls}=setup();
 const saved=await service.save({taskId:3,ownerUserId:9,input:{purpose:"Build feature",locationType:"REMOTE",recurrence:"NONE"}});
 assert.equal(saved.task_id,3);
 assert.equal(calls.find(([k])=>k==="owned")[1].collectionId,null);
 assert.equal(calls.find(([k])=>k==="save")[1].collectionId,null);
 const found=await service.get({taskId:3,ownerUserId:9});
 assert.equal(found.purpose,"Focus");
});
test("task context requires task ownership",async()=>{
 const {service}=setup({async findOwnedTask(){return null;}});
 await assert.rejects(service.get({taskId:3,ownerUserId:9}),e=>e.code==="TASK_NOT_FOUND"&&e.statusCode===404);
});
test("task context validates planned date ordering",async()=>{
 const {service,calls}=setup();
 await assert.rejects(service.save({taskId:3,ownerUserId:9,input:{plannedStartAt:"2026-02-02",plannedEndAt:"2026-02-01"}}),e=>e.code==="TASK_CONTEXT_DATE_ORDER_INVALID");
 assert.equal(calls.some(([k])=>k==="save"),false);
});
test("task context can be removed without deleting task",async()=>{
 const {service,calls}=setup();
 assert.equal(await service.remove({taskId:3,ownerUserId:9}),true);
 assert.deepEqual(calls.at(-1),["remove",{taskId:3}]);
});
