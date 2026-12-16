function fail(message,code,statusCode=400){throw Object.assign(new Error(message),{code,statusCode});}
function validId(value,label){const n=Number(value);if(!Number.isSafeInteger(n)||n<1)fail(`A valid ${label} is required.`,"VALIDATION_ERROR");return n;}
function calculateDuration(events,now=new Date()){
  const ordered=[...events].sort((a,b)=>new Date(a.occurred_at)-new Date(b.occurred_at));
  let startedAt=null,totalMs=0;
  for(const event of ordered){
    const at=new Date(event.occurred_at).getTime();if(!Number.isFinite(at))continue;
    const type=String(event.event_type||"").toUpperCase();
    if((type==="STARTED"||type==="RESUMED")&&startedAt===null)startedAt=at;
    else if((type==="PAUSED"||type==="COMPLETED")&&startedAt!==null){totalMs+=Math.max(0,at-startedAt);startedAt=null;}
  }
  if(startedAt!==null)totalMs+=Math.max(0,now.getTime()-startedAt);
  return {totalMilliseconds:totalMs,totalSeconds:Math.floor(totalMs/1000),isRunning:startedAt!==null,currentSessionStartedAt:startedAt===null?null:new Date(startedAt).toISOString()};
}
export function createTaskTimelineService({repository,clock=()=>new Date()}={}){
  if(!repository||!["findOwnedTask","listStatusHistory","listActivity"].every(k=>typeof repository[k]==="function"))throw new TypeError("A complete task timeline repository is required.");
  return Object.freeze({async get({taskId,collectionId=null,ownerUserId}){
    const task=await repository.findOwnedTask({taskId:validId(taskId,"task id"),collectionId:collectionId==null?null:validId(collectionId,"collection id"),ownerUserId:validId(ownerUserId,"user id")});
    if(!task)fail("Task was not found.","TASK_NOT_FOUND",404);
    const [statuses,activities,executions]=await Promise.all([repository.listStatusHistory({taskId:Number(taskId)}),repository.listActivity({taskId:Number(taskId)}),typeof repository.listExecutions==="function"?repository.listExecutions({taskId:Number(taskId)}):Promise.resolve([])]);
    const events=[
      ...statuses.map(item=>({id:`status-${item.id}`,kind:"STATUS",eventType:item.next_status,previousStatus:item.previous_status,note:item.note,occurredAt:item.changed_at,source:item.change_source})),
      ...activities.map(item=>({id:`activity-${item.id}`,kind:"ACTIVITY",eventType:item.event_type,note:item.note,locationName:item.location_name,occurredAt:item.occurred_at,source:"ACTIVITY"})),
      ...executions.map(item=>{const snapshot=item.input_snapshot&&typeof item.input_snapshot==="object"?item.input_snapshot:{};const summary=snapshot.resourceExecutionSummary||{};return {id:`execution-${item.id}`,kind:"AI_EXECUTION",eventType:`AI_EXECUTION_${String(item.status||"UNKNOWN").toUpperCase()}`,executionId:item.id,retryOfExecutionId:snapshot.retryOfExecutionId||null,provider:item.provider,model:item.model,resultPreview:typeof item.result_text==="string"?item.result_text.slice(0,500):null,errorCode:item.error_code,errorMessage:item.error_message,resourceSummary:{total:Number(summary.total)||0,succeeded:Number(summary.succeeded)||0,failed:Number(summary.failed)||0,skipped:Number(summary.skipped)||0},resourceResults:Array.isArray(snapshot.resourceExecutionResults)?snapshot.resourceExecutionResults.map(result=>{let preview=null;if(result.result!==undefined){try{preview=(typeof result.result==="string"?result.result:JSON.stringify(result.result)).slice(0,400);}catch{preview="[Result preview unavailable]";}}return {resourceType:result.resourceType,operation:result.operation,status:result.status,code:result.code,resultPreview:preview};}):[],occurredAt:item.completed_at||item.started_at||item.created_at,source:"AI_EXECUTION"};}),
    ].sort((a,b)=>new Date(b.occurredAt)-new Date(a.occurredAt));
    return {task:{id:Number(task.id),title:task.title,status:task.status},duration:calculateDuration(activities,clock()),events};
  }});
}
