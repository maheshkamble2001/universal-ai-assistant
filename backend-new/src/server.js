import "dotenv/config";
import {createApp} from "./app/app.js";
import {loadConfig} from "./core/config/env.js";
import {createLogger} from "./core/logging/logger.js";
import {createRedisClient} from "./core/cache/createRedisClient.js";
async function start(){
  const config=loadConfig();const logger=createLogger({level:config.logLevel});let redisConnection=null;
  if(config.redisUrl){redisConnection=createRedisClient({url:config.redisUrl,keyPrefix:config.redisKeyPrefix,logger});await redisConnection.connect();}
  const app=createApp({config,logger,redis:redisConnection?.client||null});
  const server=app.listen(config.port,config.host,()=>logger.info("server.started",{host:config.host,port:config.port,environment:config.nodeEnv}));
  let closing=false;
  async function shutdown(signal){if(closing)return;closing=true;logger.info("server.shutdown.started",{signal});server.close(async error=>{if(error){logger.error("server.shutdown.failed",{message:error.message});process.exitCode=1;}try{await redisConnection?.close();}catch(e){logger.error("redis.shutdown.failed",{message:e.message});process.exitCode=1;}});}
  for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>{void shutdown(signal);});
  process.once("unhandledRejection",reason=>logger.error("process.unhandled_rejection",{message:reason instanceof Error?reason.message:String(reason)}));
}
start().catch(error=>{process.stderr.write(JSON.stringify({level:"error",event:"server.startup.failed",message:error.message})+"\n");process.exitCode=1;});
