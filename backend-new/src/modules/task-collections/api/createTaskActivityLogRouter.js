import {Router} from "express";
import {createTaskActivityLogController} from "./createTaskActivityLogController.js";
export function createTaskActivityLogRouter({service}={}) {
  const controller=createTaskActivityLogController({service}),router=Router();
  router.get("/tasks/:taskId/activity",controller.list);
  router.post("/tasks/:taskId/activity",controller.create);
  router.get("/:collectionId/tasks/:taskId/activity",controller.list);
  router.post("/:collectionId/tasks/:taskId/activity",controller.create);
  return router;
}
