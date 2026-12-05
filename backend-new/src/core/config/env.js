const DEFAULTS={NODE_ENV:"development",PORT:"5000",HOST:"0.0.0.0",LOG_LEVEL:"info",JSON_BODY_LIMIT:"2mb",ENCRYPTION_ENABLED:"false",REDIS_KEY_PREFIX:"uaa:",VITE_ENCRYPTION_KEY:"universal-ai-assistant:transport:v1"};
function parseBoolean(value){const v=String(value??"false").trim().toLowerCase();if(v==="true")return true;if(v==="false")return false;throw new Error("ENCRYPTION_ENABLED must be either true or false.");}
function parseEncryptionKey(value){
 const raw=String(value??"").trim();
 if(!raw)return null;
 let key;
 if(/^[a-fA-F0-9]{64}$/.test(raw))key=Buffer.from(raw,"hex");
 else {try{key=Buffer.from(raw,"base64url");}catch{throw new Error("ENCRYPTION_KEY must be 32 bytes encoded as 64 hex characters or base64url.");}}
 if(key.length!==32)throw new Error("ENCRYPTION_KEY must decode to exactly 32 bytes (AES-256).");
 return key;
}
function databaseDefinition(env,{id,name,envKey}){const raw=String(env[envKey]||"").trim();if(!raw)return null;let parsed;try{parsed=new URL(raw);}catch{throw new Error(`${envKey} must be a valid PostgreSQL URL.`);}if(!["postgres:","postgresql:"].includes(parsed.protocol))throw new Error(`${envKey} must use PostgreSQL protocol.`);return Object.freeze({id,name,type:"postgres",role:"application",enabled:true,config:Object.freeze({url:raw,pool:Object.freeze({max:5,min:0,acquire:15000,idle:10000})})});}
export function loadConfig(env=process.env){
 const port=Number(env.PORT??DEFAULTS.PORT);if(!Number.isInteger(port)||port<1||port>65535)throw new Error("PORT must be an integer between 1 and 65535.");
 const nodeEnv=env.NODE_ENV||DEFAULTS.NODE_ENV,encryptionEnabled=parseBoolean(env.ENCRYPTION_ENABLED??DEFAULTS.ENCRYPTION_ENABLED),redisUrl=String(env.REDIS_URL??"").trim(),jwtSecret=String(env.JWT_SECRET??""),encryptionKey=parseEncryptionKey(env.ENCRYPTION_KEY),encryptionContext=String(env.VITE_ENCRYPTION_KEY??DEFAULTS.VITE_ENCRYPTION_KEY).trim();
 if(encryptionEnabled&&!redisUrl)throw new Error("REDIS_URL is required when ENCRYPTION_ENABLED=true.");
 if(encryptionEnabled&&!encryptionKey)throw new Error("ENCRYPTION_KEY is required when ENCRYPTION_ENABLED=true.");
 if(!encryptionContext||encryptionContext.length>256)throw new Error("VITE_ENCRYPTION_KEY must be a non-empty public context string up to 256 characters.");
 const databaseConnections=[databaseDefinition(env,{id:"neon",name:"Neon PostgreSQL",envKey:"NEON_DATABASE_URL"}),databaseDefinition(env,{id:"prisma",name:"Prisma PostgreSQL",envKey:"PRISMA_DATABASE_URL"}),databaseDefinition(env,{id:"supabase",name:"Supabase PostgreSQL",envKey:"SUPABASE_DATABASE_URL"})].filter(Boolean);
 return Object.freeze({nodeEnv,isProduction:nodeEnv==="production",port,host:env.HOST||DEFAULTS.HOST,logLevel:env.LOG_LEVEL||DEFAULTS.LOG_LEVEL,jsonBodyLimit:env.JSON_BODY_LIMIT||DEFAULTS.JSON_BODY_LIMIT,encryptionEnabled,encryptionKey,encryptionContext,redisUrl:redisUrl||null,redisKeyPrefix:env.REDIS_KEY_PREFIX||DEFAULTS.REDIS_KEY_PREFIX,jwtSecret:jwtSecret||null,databaseConnections:Object.freeze(databaseConnections),corsOrigins:Object.freeze(String(env.CORS_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean))});
}
