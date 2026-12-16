const EVENTS = new Set(["STARTED","PAUSED","RESUMED","COMPLETED","NOTE","LOCATION_CHANGED"]);
function fail(message, code, statusCode=400) { throw Object.assign(new Error(message), { code, statusCode }); }
function positiveId(value,label) { const n=Number(value); if(!Number.isSafeInteger(n)||n<1) fail(`A valid ${label} is required.`,"VALIDATION_ERROR"); return n; }
export function createTaskActivityLogService({ repository }={}) {
  if(!repository || !["findOwnedTask","list","create"].every(k=>typeof repository[k]==="function")) throw new TypeError("A complete task activity repository is required.");
  async function owned({taskId,collectionId,ownerUserId}) {
    const task=await repository.findOwnedTask({taskId:positiveId(taskId,"task id"),collectionId:collectionId==null?null:positiveId(collectionId,"collection id"),ownerUserId:positiveId(ownerUserId,"user id")});
    if(!task) fail("Task was not found.","TASK_NOT_FOUND",404);
  }
  return Object.freeze({
    async list(args) { await owned(args); return repository.list({taskId:Number(args.taskId),limit:Math.min(100,Math.max(1,Number(args.limit)||50))}); },
    async create(args) {
      await owned(args);
      const eventType=String(args.input?.eventType||"").toUpperCase();
      if(!EVENTS.has(eventType)) fail("A supported activity event type is required.","INVALID_ACTIVITY_EVENT");
      const note=String(args.input?.note||"").trim();
      const locationName=String(args.input?.locationName||"").trim();
      if(note.length>5000 || locationName.length>500) fail("Activity note or location is too long.","INVALID_ACTIVITY_DETAILS");
      if(eventType==="NOTE"&&!note) fail("A note is required for NOTE events.","NOTE_REQUIRED");
      if(eventType==="LOCATION_CHANGED"&&!locationName) fail("A location is required for LOCATION_CHANGED events.","LOCATION_REQUIRED");
      const occurredAt=args.input?.occurredAt ? new Date(args.input.occurredAt) : new Date();
      if(Number.isNaN(occurredAt.getTime())) fail("A valid activity date is required.","INVALID_OCCURRED_AT");
      return repository.create({taskId:Number(args.taskId),collectionId:args.collectionId==null?null:Number(args.collectionId),userId:positiveId(args.ownerUserId,"user id"),eventType,note,locationName:locationName||null,occurredAt:occurredAt.toISOString()});
    },
  });
}
