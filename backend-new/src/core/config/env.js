const DEFAULTS={NODE_ENV:"development",PORT:"5001",HOST:"0.0.0.0",LOG_LEVEL:"info",JSON_BODY_LIMIT:"80mb",ENCRYPTION_ENABLED:"false",ENCRYPTION_TEST_API_ENABLED:"false",REDIS_KEY_PREFIX:"uaa:",VITE_ENCRYPTION_KEY:"universal-ai-assistant:transport:v1",PROVIDER_HEALTH_CHECK_INTERVAL_MS:"900000",CHAT_AI_DYNAMIC_MODEL_SELECTION:"false",SERVER_STORAGE_ROOT:"",NAS_STORAGE_ROOT:"",STORAGE_DEFAULT_PROVIDER:"",STORAGE_FALLBACK_PROVIDERS:"",STORAGE_CATEGORY_PROVIDER_MAP:"",SUPABASE_STORAGE_URL:"",SUPABASE_STORAGE_BUCKET:"",SUPABASE_SERVICE_ROLE_KEY:"",S3_ENDPOINT:"",S3_REGION:"auto",S3_BUCKET:"",S3_ACCESS_KEY_ID:"",S3_SECRET_ACCESS_KEY:"",S3_FORCE_PATH_STYLE:"false"};
function parseBoolean(value,name="ENCRYPTION_ENABLED"){const v=String(value??"false").trim().toLowerCase();if(v==="true")return true;if(v==="false")return false;throw new Error(`${name} must be either true or false.`);}
function parseIntegerInRange(value,{name,min,max,fallback}){const raw=value===undefined||value===null||String(value).trim()===""?fallback:value;const parsed=Number(raw);if(!Number.isSafeInteger(parsed)||parsed<min||parsed>max)throw new Error(`${name} must be an integer between ${min} and ${max}.`);return parsed;}
function parseEncryptionKey(value){const raw=String(value??"").trim();if(!raw)return null;let key;if(/^[a-fA-F0-9]{64}$/.test(raw))key=Buffer.from(raw,"hex");else{if(!/^[A-Za-z0-9_-]{43}$/.test(raw))throw new Error("ENCRYPTION_KEY must be 64 hex characters or a canonical 43-character base64url value.");key=Buffer.from(raw,"base64url");if(key.toString("base64url")!==raw)throw new Error("ENCRYPTION_KEY must use canonical base64url encoding.");}if(key.length!==32)throw new Error("ENCRYPTION_KEY must decode to exactly 32 bytes (AES-256).");return key;}
function databaseDefinition(env,{id,name,envKey}){const raw=String(env[envKey]||"").trim();if(!raw)return null;let parsed;try{parsed=new URL(raw);}catch{throw new Error(`${envKey} must be a valid PostgreSQL URL.`);}if(!["postgres:","postgresql:"].includes(parsed.protocol))throw new Error(`${envKey} must use PostgreSQL protocol.`);return Object.freeze({id,name,type:"postgres",role:"application",enabled:true,config:Object.freeze({url:raw,pool:Object.freeze({max:5,min:0,acquire:15000,idle:10000})})});}
export function loadConfig(env=process.env){
 const port=Number(env.PORT??DEFAULTS.PORT);if(!Number.isInteger(port)||port<1||port>65535)throw new Error("PORT must be an integer between 1 and 65535.");
 const nodeEnv=env.NODE_ENV||DEFAULTS.NODE_ENV,encryptionEnabled=parseBoolean(env.ENCRYPTION_ENABLED??DEFAULTS.ENCRYPTION_ENABLED),encryptionTestEnabled=parseBoolean(env.ENCRYPTION_TEST_API_ENABLED??DEFAULTS.ENCRYPTION_TEST_API_ENABLED,"ENCRYPTION_TEST_API_ENABLED"),redisUrl=String(env.REDIS_URL??"").trim(),jwtSecret=String(env.JWT_SECRET??""),encryptionKey=parseEncryptionKey(env.ENCRYPTION_KEY),encryptionContext=String(env.VITE_ENCRYPTION_KEY??DEFAULTS.VITE_ENCRYPTION_KEY).trim();
 if(nodeEnv==="production"&&!redisUrl)throw new Error("REDIS_URL is required in production.");
 if(encryptionEnabled&&!redisUrl)throw new Error("REDIS_URL is required when ENCRYPTION_ENABLED=true.");
 if(encryptionEnabled&&!encryptionKey)throw new Error("ENCRYPTION_KEY is required when ENCRYPTION_ENABLED=true.");
 if(encryptionTestEnabled&&nodeEnv==="production")throw new Error("ENCRYPTION_TEST_API_ENABLED must be false in production.");
 if(!encryptionContext||Buffer.byteLength(encryptionContext,"utf8")>256)throw new Error("VITE_ENCRYPTION_KEY must be a non-empty public context string up to 256 UTF-8 bytes.");
 const chatAIDynamicModelSelection=parseBoolean(env.CHAT_AI_DYNAMIC_MODEL_SELECTION??DEFAULTS.CHAT_AI_DYNAMIC_MODEL_SELECTION,"CHAT_AI_DYNAMIC_MODEL_SELECTION");
 const providerHealthCheckIntervalMs=parseIntegerInRange(env.PROVIDER_HEALTH_CHECK_INTERVAL_MS,{name:"PROVIDER_HEALTH_CHECK_INTERVAL_MS",min:60000,max:86400000,fallback:DEFAULTS.PROVIDER_HEALTH_CHECK_INTERVAL_MS});
 const serverStorageRoot=String(env.SERVER_STORAGE_ROOT??DEFAULTS.SERVER_STORAGE_ROOT).trim()||null;
 const nasStorageRoot=String(env.NAS_STORAGE_ROOT??DEFAULTS.NAS_STORAGE_ROOT).trim()||null;
 const storageDefaultProviderId=String(env.STORAGE_DEFAULT_PROVIDER??DEFAULTS.STORAGE_DEFAULT_PROVIDER).trim().toLowerCase()||null;
 const storageFallbackProviderIds=Object.freeze(String(env.STORAGE_FALLBACK_PROVIDERS??DEFAULTS.STORAGE_FALLBACK_PROVIDERS).split(",").map(value=>value.trim().toLowerCase()).filter(Boolean));
 if(storageFallbackProviderIds.some(id=>!/^[a-z0-9][a-z0-9-]{1,63}$/.test(id))||new Set(storageFallbackProviderIds).size!==storageFallbackProviderIds.length)throw new Error("STORAGE_FALLBACK_PROVIDERS must contain unique lowercase provider identifiers separated by commas.");
 let storageCategoryProviderMap={};
 const rawStorageCategoryProviderMap=String(env.STORAGE_CATEGORY_PROVIDER_MAP??DEFAULTS.STORAGE_CATEGORY_PROVIDER_MAP).trim();
 if(rawStorageCategoryProviderMap){try{storageCategoryProviderMap=JSON.parse(rawStorageCategoryProviderMap);}catch{throw new Error("STORAGE_CATEGORY_PROVIDER_MAP must be valid JSON.");}
  if(!storageCategoryProviderMap||typeof storageCategoryProviderMap!=="object"||Array.isArray(storageCategoryProviderMap)||Object.entries(storageCategoryProviderMap).some(([category,id])=>!/^[a-z][a-z0-9-]{0,31}$/.test(category)||typeof id!=="string"||!/^[a-z0-9][a-z0-9-]{1,63}$/.test(id)))throw new Error("STORAGE_CATEGORY_PROVIDER_MAP must map category names to provider identifiers.");
 }
 storageCategoryProviderMap=Object.freeze({...storageCategoryProviderMap});
 if(storageDefaultProviderId&&!/^[a-z0-9][a-z0-9-]{1,63}$/.test(storageDefaultProviderId))throw new Error("STORAGE_DEFAULT_PROVIDER must be a lowercase provider identifier.");
 const supabaseStorageUrl=String(env.SUPABASE_STORAGE_URL??DEFAULTS.SUPABASE_STORAGE_URL).trim()||null;
 if(supabaseStorageUrl){let parsed;try{parsed=new URL(supabaseStorageUrl);}catch{throw new Error("SUPABASE_STORAGE_URL must be a valid HTTPS URL.");}if(parsed.protocol!=="https:")throw new Error("SUPABASE_STORAGE_URL must use HTTPS.");}
 const supabaseStorageBucket=String(env.SUPABASE_STORAGE_BUCKET??DEFAULTS.SUPABASE_STORAGE_BUCKET).trim()||null;
 const supabaseServiceRoleKey=String(env.SUPABASE_SERVICE_ROLE_KEY??DEFAULTS.SUPABASE_SERVICE_ROLE_KEY).trim()||null;
 const s3Endpoint=String(env.S3_ENDPOINT??DEFAULTS.S3_ENDPOINT).trim()||null;
 const s3Region=String(env.S3_REGION??DEFAULTS.S3_REGION).trim()||"auto";
 const s3Bucket=String(env.S3_BUCKET??DEFAULTS.S3_BUCKET).trim()||null;
 const s3AccessKeyId=String(env.S3_ACCESS_KEY_ID??DEFAULTS.S3_ACCESS_KEY_ID).trim()||null;
 const s3SecretAccessKey=String(env.S3_SECRET_ACCESS_KEY??DEFAULTS.S3_SECRET_ACCESS_KEY).trim()||null;
 const s3ForcePathStyle=parseBoolean(env.S3_FORCE_PATH_STYLE??DEFAULTS.S3_FORCE_PATH_STYLE,"S3_FORCE_PATH_STYLE");
 const databaseConnections=[databaseDefinition(env,{id:"supabase",name:"Supabase PostgreSQL (Primary)",envKey:"SUPABASE_DATABASE_URL"})].filter(Boolean);
 return Object.freeze({nodeEnv,isProduction:nodeEnv==="production",port,host:env.HOST||DEFAULTS.HOST,logLevel:env.LOG_LEVEL||DEFAULTS.LOG_LEVEL,jsonBodyLimit:env.JSON_BODY_LIMIT||DEFAULTS.JSON_BODY_LIMIT,encryptionEnabled,encryptionTestEnabled,encryptionKey,encryptionContext,redisUrl:redisUrl||null,redisKeyPrefix:env.REDIS_KEY_PREFIX||DEFAULTS.REDIS_KEY_PREFIX,jwtSecret:jwtSecret||null,providerHealthCheckIntervalMs,chatAIDynamicModelSelection,serverStorageRoot,nasStorageRoot,storageDefaultProviderId,storageFallbackProviderIds,storageCategoryProviderMap,supabaseStorageUrl,supabaseStorageBucket,supabaseServiceRoleKey,s3Endpoint,s3Region,s3Bucket,s3AccessKeyId,s3SecretAccessKey,s3ForcePathStyle,databaseConnections:Object.freeze(databaseConnections),corsOrigins:Object.freeze(String(env.CORS_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean))});
}
