import express from "express";
import helmet from "helmet";
import compression from "compression";
import cors from "cors";
import {loadConfig} from "../core/config/env.js";
import {createLogger} from "../core/logging/logger.js";
import {requestContext} from "../core/middleware/requestContext.js";
import {createCorsOptions} from "../core/security/corsPolicy.js";
import {notFoundHandler} from "../core/http/notFoundHandler.js";
import {errorHandler} from "../core/errors/errorHandler.js";
import {registerRoutes} from "./routes.js";
export function createApp({config=loadConfig(),logger=createLogger({level:config.logLevel}),redis=null,databaseRuntime=null,identityRuntime=null,queueManager=null,cacheService=null,workerManager=null,githubRepositoryRuntime=null}={}){
 const app=express();app.disable("x-powered-by");app.set("trust proxy",config.isProduction?1:false);
 app.use(requestContext);app.use(helmet());app.use(compression());app.use(cors(createCorsOptions(config.corsOrigins)));
 app.use(express.json({limit:config.jsonBodyLimit}));app.use(express.urlencoded({extended:false,limit:config.jsonBodyLimit}));
 registerRoutes(app,{logger,config,redis,databaseRuntime,identityRuntime,queueManager,cacheService,workerManager,githubRepositoryRuntime});app.use(notFoundHandler);app.use(errorHandler(logger));return app;
}
