import test from "node:test";
import assert from "node:assert/strict";
import {createTaskTimelineService} from "../../../../src/modules/task-collections/application/taskTimelineService.js";
function setup({activities=[],statuses=[],task={id:1,title:"Example",status:"IN_PROGRESS"}}={}){
 const repository={async findOwnedTask(){return task;},async listActivity(){return activities;},async listStatusHistory(){return statuses;},async listExecutions(){return [];}};
 return createTaskTimelineService({repository,clock:()=>new Date("2026-12-16T12:00:00.000Z")});
}
test("timeline calculates active and paused work intervals",async()=>{
 const service=setup({activities:[
  {id:1,event_type:"STARTED",occurred_at:"2026-12-16T10:00:00.000Z"},
  {id:2,event_type:"PAUSED",occurred_at:"2026-12-16T10:30:00.000Z"},
  {id:3,event_type:"RESUMED",occurred_at:"2026-12-16T11:00:00.000Z"},
 ]});
 const result=await service.get({taskId:1,ownerUserId:5});
 assert.equal(result.duration.totalSeconds,5400);
 assert.equal(result.duration.isRunning,true);
});
test("timeline combines status and activity events newest first",async()=>{
 const service=setup({statuses:[{id:2,next_status:"DONE",changed_at:"2026-12-16T11:00:00.000Z"}],activities:[{id:1,event_type:"STARTED",occurred_at:"2026-12-16T10:00:00.000Z"}]});
 const result=await service.get({taskId:1,ownerUserId:5});
 assert.equal(result.events[0].kind,"STATUS");
 assert.equal(result.events.length,2);
});
test("timeline includes AI execution and resource operation outcomes in chronological feed",async()=>{
 const service=createTaskTimelineService({repository:{async findOwnedTask(){return {id:1,title:"Example",status:"DONE"};},async listActivity(){return [];},async listStatusHistory(){return [];},async listExecutions(){return [{id:9,status:"FAILED",provider:"anthropic",model:"claude-haiku-5-5",error_code:"TOOL_FAILED",error_message:"Adapter failed",created_at:"2026-12-16T11:00:00.000Z",input_snapshot:{retryOfExecutionId:8,resourceExecutionSummary:{total:2,succeeded:1,failed:1,skipped:0},resourceExecutionResults:[{resourceType:"TOOL",operation:"run",status:"SUCCEEDED",result:{message:"Created artifact",id:42}},{resourceType:"TOOL",operation:"run",status:"FAILED",code:"TOOL_FAILED"}]}}];}}});
 const result=await service.get({taskId:1,ownerUserId:5});
 assert.equal(result.events[0].kind,"AI_EXECUTION");
 assert.equal(result.events[0].provider,"anthropic");
 assert.equal(result.events[0].resourceSummary.failed,1);
 assert.equal(result.events[0].resourceResults[0].resultPreview,'{"message":"Created artifact","id":42}');
 assert.equal(result.events[0].resourceResults[1].code,"TOOL_FAILED");
 assert.equal(result.events[0].retryOfExecutionId,8);
});
test("timeline denies access to tasks not owned by user",async()=>{
 const service=createTaskTimelineService({repository:{async findOwnedTask(){return null;},async listActivity(){return[];},async listStatusHistory(){return[];}}});
 await assert.rejects(service.get({taskId:1,ownerUserId:5}),error=>error.code==="TASK_NOT_FOUND"&&error.statusCode===404);
});
