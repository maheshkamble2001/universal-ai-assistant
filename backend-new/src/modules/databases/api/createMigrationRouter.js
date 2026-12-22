import {Router} from "express";
import {createMigrationController} from "./createMigrationController.js";
export function createMigrationRouter({authenticate,databaseRuntime,historyDatabase=null,approvalService=null}={}){
 if(typeof authenticate!=="function")throw new TypeError("Authentication middleware is required.");
 const router=Router(),controller=createMigrationController({databaseRuntime,historyDatabase,approvalService});
 router.use(authenticate);
 router.get("/history",controller.history);
 router.get("/:databaseId/tables",controller.legacyTables);
 router.get("/:databaseId/schema",controller.legacySchema);
 router.get("/:databaseId/tables/:table/columns",controller.legacyColumns);
 router.post("/:databaseId/operations/execute",controller.legacyOperation);
 router.get("/history/:migrationId",controller.historyDetail);
 router.post("/:targetId/migrate/:sourceId",controller.legacyMigrate);
 router.post("/preview",controller.preview);
 router.post("/execute",controller.execute);
 return router;
}
