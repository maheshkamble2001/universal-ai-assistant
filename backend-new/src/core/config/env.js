const DEFAULTS={NODE_ENV:"development",PORT:"5001",HOST:"0.0.0.0",LOG_LEVEL:"info",JSON_BODY_LIMIT:"100kb",ENCRYPTION_ENABLED:"false",REDIS_KEY_PREFIX:"uaa:"};
function parseBoolean(value){const v=String(value??"false").trim().toLowerCase();if(v==="true")return true;if(v==="false")return false;throw new Error("ENCRYPTION_ENABLED must be either true or false.");}
export function loadConfig(env=process.env){
  const port=Number(env.PORT??DEFAULTS.PORT);
  if(!Number.isInteger(port)||port<1||port>65535) throw new Error("PORT must be an integer between 1 and 65535.");
  const nodeEnv=env.NODE_ENV||DEFAULTS.NODE_ENV;
  const encryptionEnabled=parseBoolean(env.ENCRYPTION_ENABLED??DEFAULTS.ENCRYPTION_ENABLED);
  const redisUrl=String(env.REDIS_URL??"").trim();
  if(encryptionEnabled&&!redisUrl) throw new Error("REDIS_URL is required when ENCRYPTION_ENABLED=true.");
  return Object.freeze({nodeEnv,isProduction:nodeEnv==="production",port,host:env.HOST||DEFAULTS.HOST,logLevel:env.LOG_LEVEL||DEFAULTS.LOG_LEVEL,jsonBodyLimit:env.JSON_BODY_LIMIT||DEFAULTS.JSON_BODY_LIMIT,encryptionEnabled,redisUrl:redisUrl||null,redisKeyPrefix:env.REDIS_KEY_PREFIX||DEFAULTS.REDIS_KEY_PREFIX,corsOrigins:Object.freeze(String(env.CORS_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean))});
}
