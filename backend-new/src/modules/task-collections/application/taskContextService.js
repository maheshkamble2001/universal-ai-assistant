import { validateTaskContext } from "../domain/taskContextPolicy.js";

function fail(message, code, statusCode = 400) { throw Object.assign(new Error(message), { code, statusCode }); }
function id(value, label) { const n=Number(value); if(!Number.isSafeInteger(n)||n<1) fail(`A valid ${label} is required.`,"VALIDATION_ERROR"); return n; }

export function createTaskContextService({ repository } = {}) {
  if (!repository || !["findOwnedTask","find","save","remove"].every(k=>typeof repository[k]==="function")) throw new TypeError("A complete task context repository is required.");
  async function owned({ taskId, collectionId, ownerUserId }) {
    const task=await repository.findOwnedTask({taskId:id(taskId,"task id"),collectionId:collectionId==null?null:id(collectionId,"collection id"),ownerUserId:id(ownerUserId,"user id")});
    if(!task) fail("Task was not found.", "TASK_NOT_FOUND",404);
    return task;
  }
  return Object.freeze({
    async get(args) { await owned(args); return repository.find({taskId:Number(args.taskId)}); },
    async save(args) {
      await owned(args);
      const checked=validateTaskContext(args.input||{});
      if(!checked.valid) fail(checked.message,checked.code);
      return repository.save({collectionId:args.collectionId==null?null:Number(args.collectionId),taskId:Number(args.taskId),values:checked.value});
    },
    async remove(args) { await owned(args); return repository.remove({taskId:Number(args.taskId)}); },
  });
}
