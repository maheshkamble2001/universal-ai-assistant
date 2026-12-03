import {Router} from "express";
import {API_PREFIX,HEALTH_PATH} from "../shared/constants/index.js";
import {createTransportEncryption} from "../modules/transport-encryption/index.js";
export function registerRoutes(app,{logger,config}){const api=Router(),encryption=createTransportEncryption({enabled:config.encryptionEnabled});api.post("/crypto/session",encryption.sessionHandler);api.use(encryption.middleware);api.get(HEALTH_PATH,(_req,res)=>res.status(200).json({success:true,mode:"parallel-scaffold",encryptionEnabled:config.encryptionEnabled,timestamp:new Date().toISOString()}));app.use(API_PREFIX,api);logger?.debug?.("routes.registered",{prefix:API_PREFIX,encryptionEnabled:config.encryptionEnabled});}
