import { Router } from "express";
import { createTaskContextController } from "./createTaskContextController.js";
export function createTaskContextRouter({service}={}) {
 const c=createTaskContextController({service}), router=Router();
 router.get("/tasks/:taskId/context",c.get); router.put("/tasks/:taskId/context",c.save); router.delete("/tasks/:taskId/context",c.remove);
 router.get("/:collectionId/tasks/:taskId/context",c.get); router.put("/:collectionId/tasks/:taskId/context",c.save); router.delete("/:collectionId/tasks/:taskId/context",c.remove);
 return router;
}
