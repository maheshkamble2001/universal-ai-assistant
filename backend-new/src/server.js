import "dotenv/config";
import {createApp} from "./app/app.js";
import {loadConfig} from "./core/config/env.js";
import {createLogger} from "./core/logging/logger.js";
import {createRedisClient} from "./core/cache/createRedisClient.js";
import {createDatabaseRuntime} from "./modules/databases/application/databaseRuntime.js";
async function start(){
 const config=loadConfig(),logger=createLogger({level:config.logLevel});let redisConnection=null;
 const databaseRuntime=createDatabaseRuntime({definitions:config.databaseConnections,logger});
 const databaseResults=await databaseRuntime.initialize();
 for(const result of databaseResults)logger.info("database.startup.result",{id:result.id,status:result.status,errorCode:result.lastErrorCode||null});
 if(config.redisUrl){
  redisConnection=createRedisClient({url:config.redisUrl,keyPrefix:config.redisKeyPrefix,logger});
  try{await redisConnection.connect();}
  catch(error){logger.error("redis.startup.failed",{code:error?.code||"REDIS_CONNECTION_FAILED",message:error.message});await redisConnection.close().catch(()=>{});redisConnection=null;if(config.encryptionEnabled)throw new Error("Redis is required while ENCRYPTION_ENABLED=true.");}
 }
 const app=createApp({config,logger,redis:redisConnection?.client||null,databaseRuntime});
 const server=app.listen(config.port,config.host,()=>logger.info("server.started",{host:config.host,port:config.port,environment:config.nodeEnv}));
 let closing=false;
 async function shutdown(signal){if(closing)return;closing=true;logger.info("server.shutdown.started",{signal});server.close(async error=>{if(error){logger.error("server.shutdown.failed",{message:error.message});process.exitCode=1;}try{await Promise.all([databaseRuntime.close(),redisConnection?.close()]);}catch(e){logger.error("infrastructure.shutdown.failed",{message:e.message});process.exitCode=1;}});}
 for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>{void shutdown(signal);});
 process.once("unhandledRejection",reason=>logger.error("process.unhandled_rejection",{message:reason instanceof Error?reason.message:String(reason)}));
}
start().catch(error=>{process.stderr.write(JSON.stringify({level:"error",event:"server.startup.failed",message:error.message})+"\n");process.exitCode=1;});
