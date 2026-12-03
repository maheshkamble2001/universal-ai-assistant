import {Router} from "express";
import {API_PREFIX,HEALTH_PATH} from "../shared/constants/index.js";
export function registerRoutes(app,{logger}){const api=Router();api.get(HEALTH_PATH,(_req,res)=>res.status(200).json({success:true,mode:"parallel-scaffold",timestamp:new Date().toISOString()}));app.use(API_PREFIX,api);logger?.debug?.("routes.registered",{prefix:API_PREFIX});}
