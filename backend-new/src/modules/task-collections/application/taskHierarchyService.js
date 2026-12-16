function problem(message, code, statusCode) { throw Object.assign(new Error(message), { code, statusCode }); }
function id(value, label) { const parsed=Number(value); if(!Number.isSafeInteger(parsed)||parsed<1) problem(`A valid ${label} is required.`,"VALIDATION_ERROR",400); return parsed; }
export function createTaskHierarchyService({repository}={}) {
 if(!repository || !["findOwnedTask","listActiveChildren"].every(key=>typeof repository[key]==="function")) throw new TypeError("Task hierarchy repository is required.");
 return Object.freeze({ async get({taskId,collectionId=null,ownerUserId}={}) {
  const task=id(taskId,"task id"), owner=id(ownerUserId,"user id"), collection=collectionId==null?null:id(collectionId,"collection id");
  const parent=await repository.findOwnedTask({taskId:task,collectionId:collection,ownerUserId:owner});
  if(!parent) problem("Task was not found.","NOT_FOUND",404);
  const children=await repository.listActiveChildren({parentTaskId:task,collectionId:collection,ownerUserId:owner});
  const active=children.filter(child=>child.status!=="CANCELLED");
  const completed=active.filter(child=>child.status==="DONE").length;
  const total=active.length;
  return {parent,children,progress:{total,completed,remaining:total-completed,percentage:total?Math.round(completed/total*100):null,hasChildren:total>0}};
 }});
}
