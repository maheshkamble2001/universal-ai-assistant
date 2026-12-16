import {Router} from "express";
import {createTaskTimelineController} from "./createTaskTimelineController.js";
export function createTaskTimelineRouter({service}={}){
 const controller=createTaskTimelineController({service}),router=Router();
 router.get("/tasks/:taskId/timeline",controller.get);
 router.get("/:collectionId/tasks/:taskId/timeline",controller.get);
 return router;
}
