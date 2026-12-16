import test from "node:test";
import assert from "node:assert/strict";
import {createTaskHierarchyService} from "../../../../src/modules/task-collections/application/taskHierarchyService.js";
function setup(children=[{id:2,status:"DONE"},{id:3,status:"IN_PROGRESS"},{id:4,status:"CANCELLED"}],parent={id:1,title:"Parent",status:"TODO"}) {
 const repository={async findOwnedTask(){return parent;},async listActiveChildren(){return children;}};
 return createTaskHierarchyService({repository});
}
test("parent progress counts completed active children and excludes cancelled children",async()=>{
 const result=await setup().get({taskId:1,collectionId:8,ownerUserId:5});
 assert.equal(result.progress.total,2); assert.equal(result.progress.completed,1); assert.equal(result.progress.remaining,1); assert.equal(result.progress.percentage,50);
});
test("parent with no children has null percentage",async()=>{
 const result=await setup([]).get({taskId:1,ownerUserId:5});
 assert.equal(result.progress.hasChildren,false); assert.equal(result.progress.percentage,null);
});
test("hierarchy access is owner scoped and missing parent returns 404",async()=>{
 const service=createTaskHierarchyService({repository:{async findOwnedTask(){return null;},async listActiveChildren(){return[];}}});
 await assert.rejects(service.get({taskId:1,ownerUserId:5}),error=>error.code==="NOT_FOUND"&&error.statusCode===404);
});
