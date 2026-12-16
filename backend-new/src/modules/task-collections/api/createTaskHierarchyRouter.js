import {Router} from "express";
import {createTaskHierarchyController} from "./createTaskHierarchyController.js";
export function createTaskHierarchyRouter({service}={}) {
 const controller=createTaskHierarchyController({service}),router=Router();
 router.get("/tasks/:taskId/hierarchy",controller.get);
 router.get("/:collectionId/tasks/:taskId/hierarchy",controller.get);
 return router;
}
