import {Router} from "express";
import {API_PREFIX,HEALTH_PATH} from "../shared/constants/index.js";
import {createTransportEncryption} from "../modules/transport-encryption/index.js";
export function registerRoutes(app,{logger,config,redis,databaseRuntime,identityRuntime=null}){
 const api=Router(),encryption=createTransportEncryption({enabled:config.encryptionEnabled,redis});
 api.post("/crypto/session",encryption.sessionHandler);
 api.use(encryption.middleware);
 api.get(HEALTH_PATH,(_req,res)=>res.status(200).json({success:true,mode:"parallel-scaffold",encryptionEnabled:config.encryptionEnabled,authenticationEnabled:Boolean(identityRuntime),databases:databaseRuntime?.statuses?.()||[],timestamp:new Date().toISOString()}));
 if(identityRuntime){
  api.use("/auth",identityRuntime.router);
  if(identityRuntime.authorizationRouter)api.use("/authorization",identityRuntime.authorizationRouter);
  if(identityRuntime.adminUsersRouter)api.use("/admin",identityRuntime.adminUsersRouter);
  if(identityRuntime.adminWorkspacesRouter)api.use("/admin/workspaces",identityRuntime.adminWorkspacesRouter);
 }
 app.use(API_PREFIX,api);
 logger?.debug?.("routes.registered",{prefix:API_PREFIX,encryptionEnabled:config.encryptionEnabled,authenticationEnabled:Boolean(identityRuntime)});
}
