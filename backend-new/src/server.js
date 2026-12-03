import "dotenv/config";
import {createApp} from "./app/app.js";
import {loadConfig} from "./core/config/env.js";
import {createLogger} from "./core/logging/logger.js";
const config=loadConfig();
const logger=createLogger({level:config.logLevel});
const app=createApp({config,logger});
const server=app.listen(config.port,config.host,()=>logger.info("server.started",{host:config.host,port:config.port,environment:config.nodeEnv}));
let shuttingDown=false;
function shutdown(signal){if(shuttingDown)return;shuttingDown=true;logger.info("server.shutdown.started",{signal});server.close((error)=>{if(error){logger.error("server.shutdown.failed",{message:error.message});process.exitCode=1;}});}
for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>shutdown(signal));
process.once("unhandledRejection",(reason)=>logger.error("process.unhandled_rejection",{message:reason instanceof Error?reason.message:String(reason)}));
