import {Router} from "express";
import {createMigrationController} from "./createMigrationController.js";
export function createMigrationRouter({authenticate,databaseRuntime}={}){if(typeof authenticate!=="function")throw new TypeError("Authentication middleware is required.");const router=Router(),controller=createMigrationController({databaseRuntime});router.use(authenticate);router.post("/preview",controller.preview);router.post("/execute",controller.execute);return router;}
