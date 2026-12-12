import {Router} from "express";
import {API_PREFIX,HEALTH_PATH} from "../shared/constants/index.js";
import {createTransportEncryption} from "../modules/transport-encryption/index.js";
import {createDecryptPayloadHandler} from "../modules/transport-encryption/api/createDecryptPayloadHandler.js";
import {createApprovalRuntime} from "../modules/approvals/infrastructure/createApprovalRuntime.js";
import {createNotificationRuntime} from "../modules/notifications/infrastructure/createNotificationRuntime.js";
import {registerNotificationModels} from "../modules/notifications/infrastructure/registerNotificationModels.js";
import {createMigrationRouter} from "../modules/databases/api/createMigrationRouter.js";
import {createDatabaseManagementRouter} from "../modules/databases/api/createDatabaseManagementRouter.js";
import {createInfrastructureRouter} from "../modules/infrastructure/api/createInfrastructureRouter.js";
import {createPromptProviderSetupRouter} from "../modules/ai/api/createPromptProviderSetupRouter.js";
import {createMainAIRouter} from "../modules/ai/api/createMainAIRouter.js";
import {createChatDataRouter} from "../modules/ai/api/createChatDataRouter.js";
import {createChatDataService} from "../modules/ai/application/createChatDataService.js";
import {registerApplicationModels} from "../database/models/registerApplicationModels.js";
import {createMainAIService} from "../modules/ai/application/createMainAIService.js";
import {createAIProgressService} from "../modules/ai/infrastructure/createAIProgressService.js";
import {createAIOrchestrator} from "../modules/ai/application/createAIOrchestrator.js";
import {createDefaultAIProviderRegistry} from "../modules/ai/infrastructure/createDefaultAIProviderRegistry.js";
import {createGeminiPromptOptimizerExecutor} from "../modules/ai/application/createGeminiPromptOptimizerExecutor.js";
import {createGeminiTtsRouter} from "../modules/ai/api/createGeminiTtsRouter.js";
import {createGoogleAIModelRouter} from "../modules/ai/api/createGoogleAIModelRouter.js";
import {createAIProviderRegistryRouter} from "../modules/ai/api/createAIProviderRegistryRouter.js";
import {createProviderManagementRouter} from "../modules/provider-management/api/createProviderManagementRouter.js";
import {createManagedAIModelsRouter} from "../modules/provider-management/api/createManagedAIModelsRouter.js";
import {registerAIModelManagementModels} from "../modules/provider-management/infrastructure/registerAIModelManagementModels.js";
import {createProviderCredentialResolver} from "../modules/provider-management/infrastructure/createProviderCredentialResolver.js";
import {registerProviderActivationAuditModel} from "../modules/provider-management/infrastructure/registerProviderActivationAuditModel.js";
import {createProviderIntelligenceRouter} from "../modules/ai/api/createProviderIntelligenceRouter.js";
import {createProviderRegistryRouter} from "../modules/provider-registry/api/createProviderRegistryRouter.js";
import {registerProviderRegistryModels} from "../modules/provider-registry/infrastructure/registerProviderRegistryModels.js";
import {createDefaultProviderIntelligenceService} from "../modules/ai/infrastructure/createDefaultProviderIntelligenceService.js";
import {createAIUtilityService} from "../modules/ai-utilities/application/createAIUtilityService.js";
import {createMainAITaskExecutor} from "../modules/ai-utilities/application/createMainAITaskExecutor.js";
import {createAdminAIUtilityRouter} from "../modules/ai-utilities/api/createAdminAIUtilityRouter.js";
import {createChatAIUtilityRouter} from "../modules/ai-utilities/api/createChatAIUtilityRouter.js";
import {createPromptOptimizerService} from "../modules/ai-utilities/application/createPromptOptimizerService.js";
import {createProviderHealthMonitor} from "../modules/provider-management/application/createProviderHealthMonitor.js";
import {createManagedRuntimeModelMapping} from "../modules/provider-management/application/createManagedRuntimeModelMapping.js";
import {createProviderQuotaService} from "../modules/provider-management/application/createProviderQuotaService.js";
import {createProviderRateLimitTelemetry} from "../modules/provider-management/application/createProviderRateLimitTelemetry.js";
import {createProviderUsageTelemetry} from "../modules/provider-management/application/createProviderUsageTelemetry.js";
import {createProviderUsageTrackedRegistry} from "../modules/ai/application/createProviderUsageTrackedRegistry.js";
import {createChatAIDynamicTaskExecutor} from "../modules/ai-utilities/application/createChatAIDynamicTaskExecutor.js";
import {createTaskCollectionRuntime} from "../modules/task-collections/infrastructure/createTaskCollectionRuntime.js";
import {createClassificationRuntime} from "../modules/classification-management/infrastructure/createClassificationRuntime.js";
import {createUserSettingsRuntime} from "../modules/user-settings/infrastructure/createUserSettingsRuntime.js";
import { installSqliteModelMirror } from "../database/sqliteModelMirror.js";
import { registerSqliteSyncModels } from "../modules/sqlite-sync/infrastructure/registerSqliteSyncModels.js";
import { registerSqliteBackupModels } from "../database/ensureApplicationSqliteSchema.js";
import { createSqliteSyncRouter } from "../modules/sqlite-sync/api/createSqliteSyncRouter.js";
import { createSqlitePullApplyEngine } from "../database/createSqlitePullApplyEngine.js";


const SQLITE_SYNC_INTERNAL_TABLES = new Set(["app_sqlite_sync_devices", "app_sqlite_sync_events"]);

function collectRegisteredTableNames(value, result = new Set(), seen = new Set()) {
 if (!value || (typeof value !== "object" && typeof value !== "function") || seen.has(value)) return result;
 seen.add(value);
 if (typeof value.getAttributes === "function" && typeof value.getTableName === "function") {
  const table = value.getTableName();
  const tableName = typeof table === "string" ? table : table.tableName;
  if (!SQLITE_SYNC_INTERNAL_TABLES.has(tableName)) result.add(tableName);
  return result;
 }
 for (const child of Object.values(value)) collectRegisteredTableNames(child, result, seen);
 return result;
}

export function registerRoutes(app,{logger,config,redis,databaseRuntime,identityRuntime=null,queueManager=null,cacheService=null,workerManager=null,sqliteConnection=null}){
 const api=Router(),encryption=createTransportEncryption({enabled:config.encryptionEnabled,redis,masterKey:config.encryptionKey,encryptionContext:config.encryptionContext,logger});
 api.post("/crypto/session",encryption.sessionHandler);
 if(config.encryptionEnabled&&config.encryptionTestEnabled){
  const decryptPayloadHandler=createDecryptPayloadHandler();
  api.post("/crypto/decrypt",(req,res)=>{
   if(config.isProduction||!req.secure&&req.get("x-forwarded-proto")!=="https"&&config.nodeEnv!=="development")return res.status(400).json({success:false,message:"HTTPS is required for decrypt requests."});
   return decryptPayloadHandler(req,res);
  });
 }
 api.get(HEALTH_PATH,(_req,res)=>res.status(200).json({success:true,mode:"parallel-scaffold",encryptionEnabled:config.encryptionEnabled,authenticationEnabled:Boolean(identityRuntime),databases:databaseRuntime?.statuses?.()||[],timestamp:new Date().toISOString()}));
 api.use(encryption.middleware);
 if(config.encryptionTestEnabled&&config.encryptionEnabled){
  api.post("/crypto/test",(req,res)=>res.status(200).json({success:true,data:{backendRequestDecryptionSuccessful:true,backendReceivedMessage:typeof req.body?.message==="string"?req.body.message:null,test:req.body?.test===true,algorithm:"ECDH-P256/HKDF-SHA256/AES-256-GCM",checkedAt:new Date().toISOString()}}));
 }
 if(identityRuntime){
  try{
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const syncModels=registerSqliteSyncModels(supabase);
   const backupModels=registerSqliteBackupModels();
   const allowedTables=Object.fromEntries(["neon","prisma","supabase"].map((source)=>[source,[...collectRegisteredTableNames(backupModels[source]||{})]]));
   const pullApplyEngine = sqliteConnection ? createSqlitePullApplyEngine({sqliteConnection,modelsBySource:backupModels,encryptionKey:config.encryptionKey}) : null;
   api.use("/sqlite-sync",createSqliteSyncRouter({models:syncModels,authenticate:identityRuntime.authenticate,encryptionKey:config.encryptionKey,allowedTables,encryptionEnabled:config.encryptionEnabled,pullApplyEngine,logger}));
   logger?.info?.("sqlite_sync.runtime.ready",{transportEncryptionEnabled:config.encryptionEnabled});
  }catch(error){
   logger?.warn?.("sqlite_sync.runtime.disabled",{code:error?.code||"SQLITE_SYNC_RUNTIME_DISABLED",message:error?.message});
   api.use("/sqlite-sync",(_req,res)=>res.status(503).json({success:false,code:"SQLITE_SYNC_RUNTIME_UNAVAILABLE",message:"SQLite sync service is unavailable. Apply the sqlite-sync SQL migration and verify Supabase and ENCRYPTION_KEY configuration."}));
  }
  try{
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const approvals=createApprovalRuntime({supabase,authenticate:identityRuntime.authenticate});
   api.use("/approvals",approvals.router);
  }catch(error){
   logger?.warn?.("approvals.runtime.disabled",{code:error?.code||"APPROVAL_RUNTIME_DISABLED"});
   api.use("/approvals",(_req,res)=>res.status(503).json({success:false,message:"Approvals service is temporarily unavailable because Supabase is not connected."}));
  }
  try{
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const notificationModels=registerNotificationModels(supabase);
   const notifications=createNotificationRuntime({models:{supabase:notificationModels},authenticate:identityRuntime.authenticate});
   api.use("/admin/notifications",notifications.router);
   logger?.info?.("notifications.runtime.ready");
  }catch(error){
   logger?.warn?.("notifications.runtime.disabled",{code:error?.code||"NOTIFICATIONS_RUNTIME_DISABLED"});
   api.use("/admin/notifications",(_req,res)=>res.status(503).json({success:false,message:"Notifications service is temporarily unavailable because Supabase is not connected."}));
  }
  let migrationHistoryDatabase=null;
  try{migrationHistoryDatabase=databaseRuntime?.getSequelize?.("supabase")||null;}
  catch(error){logger?.warn?.("migration.history.disabled",{code:error?.code||"SUPABASE_UNAVAILABLE"});}
  api.use("/migrations",createMigrationRouter({authenticate:identityRuntime.authenticate,databaseRuntime,historyDatabase:migrationHistoryDatabase}));
  api.use("/database-migration",createMigrationRouter({authenticate:identityRuntime.authenticate,databaseRuntime,historyDatabase:migrationHistoryDatabase}));
  api.use("/databases",createDatabaseManagementRouter({authenticate:identityRuntime.authenticate,databaseRuntime}));
  api.use("/admin/infrastructure",createInfrastructureRouter({authenticate:identityRuntime.authenticate,redis,config,queueManager,cacheService,workerManager,identityRuntime,getEncryptionSessionStats:encryption.getSessionStats}));
  api.use("/admin/prompt-ai",createPromptProviderSetupRouter({authenticate:identityRuntime.authenticate}));
  // Managed model records and test history belong to Prisma PostgreSQL.
  // Sequelize definitions do not create or alter existing database tables.
  let managedModels=null;
  try {
   const prisma=databaseRuntime?.getSequelize?.("prisma");
   if(!prisma)throw Object.assign(new Error("Prisma is unavailable."),{code:"PRISMA_UNAVAILABLE"});
   managedModels=registerAIModelManagementModels(prisma);
   logger?.info?.("provider_management.models.ready");
  } catch(error) {
   logger?.warn?.("provider_management.models.disabled",{code:error?.code||"PRISMA_UNAVAILABLE"});
  }
  const credentialResolver=managedModels ? createProviderCredentialResolver({AIProvider:managedModels.AIProvider,AIProviderReportingCredential:managedModels.AIProviderReportingCredential,encryptionKey:config.encryptionKey}) : null;
  let providerActivationAudit=null;
  try {
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   providerActivationAudit=registerProviderActivationAuditModel(supabase);
  } catch(error) {
   logger?.warn?.("provider_management.activation_audit.disabled",{code:error?.code||"SUPABASE_UNAVAILABLE"});
  }
  const providerUsageTelemetry=createProviderUsageTelemetry({redis,logger});
  const providerRateLimitTelemetry=createProviderRateLimitTelemetry({redis,logger});
  const aiProviderRegistry=createDefaultAIProviderRegistry({credentialResolver,rateLimitTelemetry:providerRateLimitTelemetry});
  const providerQuotaService=managedModels && credentialResolver
   ? createProviderQuotaService({models:managedModels,credentialResolver,rateLimitTelemetry:providerRateLimitTelemetry})
   : null;
  const usageTrackedAIProviderRegistry=createProviderUsageTrackedRegistry({registry:aiProviderRegistry,telemetry:providerUsageTelemetry});
  const getHealthExecutionStatus=typeof queueManager?.getProviderHealthExecutionStatus==="function" ? ()=>queueManager.getProviderHealthExecutionStatus() : null;
  // Recurring provider checks are isolated on their own BullMQ queue. If Redis is
  // unavailable, the rest of the API remains operational and scheduled checks stay disabled.
  if(managedModels && queueManager && workerManager) {
   try {
    const providerHealthMonitor=createProviderHealthMonitor({
     registry:aiProviderRegistry,
     models:managedModels,
     logger
    });
    workerManager.registerProcessor("providerHealth",async(job)=>{
     if(job.name!=="provider-health-check")throw new Error(`Unsupported provider health job: ${job.name}`);
     const summary=await providerHealthMonitor.runOnce();
     logger?.info?.("provider.health.check.completed",{
      tested:summary.tested,succeeded:summary.succeeded,failed:summary.failed,skipped:summary.skipped||0
     });
     return summary;
    });
    void queueManager.scheduleProviderHealthChecks({
     intervalMs:config.providerHealthCheckIntervalMs
    }).then(()=>logger?.info?.("provider.health.scheduler.ready",{
     intervalMs:config.providerHealthCheckIntervalMs
    })).catch((error)=>logger?.warn?.("provider.health.scheduler.disabled",{
     code:error?.code||"PROVIDER_HEALTH_SCHEDULER_FAILED",message:error?.message
    }));
   } catch(error) {
    logger?.warn?.("provider.health.monitor.disabled",{
     code:error?.code||"PROVIDER_HEALTH_MONITOR_INIT_FAILED",message:error?.message
    });
   }
  } else {
   logger?.info?.("provider.health.scheduler.unavailable",{
    reason:!managedModels?"MANAGED_MODELS_UNAVAILABLE":!queueManager?"REDIS_QUEUE_UNAVAILABLE":"QUEUE_WORKER_UNAVAILABLE"
   });
  }
  const runtimeModelMapping=managedModels
   ? createManagedRuntimeModelMapping({models:managedModels,runtimeRegistry:aiProviderRegistry})
   : null;
  const resolveEligibleAIModels=()=>runtimeModelMapping
   ? runtimeModelMapping.resolveEligibleModels()
   : Promise.resolve([]);
  const aiOrchestrator=createAIOrchestrator({registry:usageTrackedAIProviderRegistry,resolveEligibleModels:resolveEligibleAIModels});
  api.use("/admin/ai-providers",createAIProviderRegistryRouter({authenticate:identityRuntime.authenticate,registry:aiProviderRegistry,managedModels,credentialResolver}));
  if(managedModels) {
   api.use("/admin/provider-management/models",createManagedAIModelsRouter({authenticate:identityRuntime.authenticate,models:managedModels,encryptionKey:config.encryptionKey,auditLogger:providerActivationAudit?.record||null,auditModel:providerActivationAudit?.AuditLog||null,getHealthExecutionStatus,usageTelemetry:providerUsageTelemetry,runtimeMapping:runtimeModelMapping,quotaService:providerQuotaService,runtimeRegistry:aiProviderRegistry}));
  } else {
   api.use("/admin/provider-management/models",(_req,res)=>res.status(503).json({
    success:false,code:"MANAGED_AI_MODELS_UNAVAILABLE",
    message:"Managed AI Models are temporarily unavailable because Prisma PostgreSQL is not connected."
   }));
  }
  api.use("/admin/provider-management",createProviderManagementRouter({authenticate:identityRuntime.authenticate}));
  // Provider Registry uses the Prisma PostgreSQL ownership boundary. It is mounted
  // only when the Prisma model connection is available; other APIs keep running.
  try {
   const providerModels=registerProviderRegistryModels(databaseRuntime.getSequelize("prisma"));
   const providerRegistryRouter=createProviderRegistryRouter({
    authenticate:identityRuntime.authenticate,
    models:providerModels,
    mainAIService:createMainAIService({credentialResolver}),
    runtimeRegistry:aiProviderRegistry,
    managedModels
   });
   api.use("/provider-registry",providerRegistryRouter);
  } catch(error) {
   logger?.warn?.("provider_registry.runtime.disabled",{code:error?.code||"PROVIDER_REGISTRY_DATABASE_UNAVAILABLE"});
   api.use("/provider-registry",(_req,res)=>res.status(503).json({
    success:false,code:"PROVIDER_REGISTRY_UNAVAILABLE",
    message:"Provider Registry is temporarily unavailable because its Prisma PostgreSQL database is not connected."
   }));
  }
  api.use("/admin/ai-providers/intelligence",createProviderIntelligenceRouter({authenticate:identityRuntime.authenticate,intelligenceService:createDefaultProviderIntelligenceService()}));

  // One shared Main AI instance serves both specialized utility systems.
  // Utilities depend on the task-executor contract, not on a provider SDK.
  // Prompt optimization uses a dedicated lightweight executor, never Main AI itself,
  // so it cannot recurse and always runs before the task model is resolved.
  const promptOptimizerExecutor=createGeminiPromptOptimizerExecutor({logger});
  const promptOptimizerService=createPromptOptimizerService({taskExecutor:promptOptimizerExecutor,logger});
  let aiProgressService=null;
  if(redis) {
   try { aiProgressService=createAIProgressService({redis}); }
   catch(error) { logger?.warn?.("ai.progress.disabled",{code:error?.code||"AI_PROGRESS_INIT_FAILED"}); }
  }
  const mainAIService=createMainAIService({promptOptimizerService,credentialResolver,orchestrator:aiOrchestrator});
  const mainAITaskExecutor=createMainAITaskExecutor({mainAIService});
  const aiUtilityService=createAIUtilityService({taskExecutor:mainAITaskExecutor});
  const chatAITaskExecutor=createChatAIDynamicTaskExecutor({fallbackExecutor:mainAITaskExecutor,registry:usageTrackedAIProviderRegistry,telemetry:providerUsageTelemetry,promptOptimizerService,enabled:config.chatAIDynamicModelSelection});
  const chatAIUtilityService=createAIUtilityService({taskExecutor:chatAITaskExecutor});
  let chatDataService=null;
  try {
   const supabaseChatDatabase=databaseRuntime.getConfiguredSequelize("supabase");
   const chatModels=registerApplicationModels({
    // Identity and workspace ownership moved to Supabase. Keep the service's
    // existing identity model group backed by that same primary connection;
    // AI Profiles remain on Prisma and conversations/messages remain on Supabase.
    neon:supabaseChatDatabase,
    prisma:databaseRuntime.getConfiguredSequelize("prisma"),
    supabase:supabaseChatDatabase
   });
   // User Settings is an independent module: its availability must not depend
   // on Chat Data service initialization.
   try {
    const userSettings=createUserSettingsRuntime({
     models:chatModels.supabase,
     authenticate:identityRuntime.authenticate
    });
    api.use("/user-settings",userSettings.router);
    logger?.info?.("user_settings.runtime.ready");
   } catch(userSettingsError) {
    logger?.warn?.("user_settings.runtime.disabled",{
     code:userSettingsError?.code||"USER_SETTINGS_RUNTIME_INIT_FAILED",
     message:userSettingsError?.message
    });
    api.use("/user-settings",(_req,res)=>res.status(503).json({
     success:false,
     code:"USER_SETTINGS_RUNTIME_INIT_FAILED",
     message:"User Settings could not initialize. Check the Supabase user_settings and user_settings_history tables and backend startup logs."
    }));
   }
   chatDataService=createChatDataService({models:chatModels,databaseRuntime,sqliteConnection});
   api.use("/ai",createChatDataRouter({authenticate:identityRuntime.authenticate,chatDataService}));
   logger?.info?.("chat_data.runtime.ready");
  } catch(error) {
   logger?.warn?.("chat_data.runtime.disabled",{code:error?.code||"CHAT_DATA_RUNTIME_DISABLED",message:error?.message});
   api.use("/user-settings",(_req,res)=>res.status(503).json({success:false,code:"USER_SETTINGS_UNAVAILABLE",message:"User settings are temporarily unavailable because the Supabase settings database runtime could not initialize."}));
   const chatRuntimeFailureCode=error?.code||"CHAT_DATA_RUNTIME_INIT_FAILED";
   const chatRuntimeFailureMessage="Chat data runtime could not initialize. Check the backend log entry chat_data.runtime.disabled for the underlying database or model-registration error.";
   api.use("/ai/profiles",(_req,res)=>res.status(503).json({success:false,code:chatRuntimeFailureCode,message:chatRuntimeFailureMessage}));
   api.use("/ai/conversations",(_req,res)=>res.status(503).json({success:false,code:chatRuntimeFailureCode,message:chatRuntimeFailureMessage}));
  }
  api.use("/ai",createMainAIRouter({authenticate:identityRuntime.authenticate,mainAIService,chatAIUtilityService,progressService:aiProgressService,chatDataService}));
  api.use("/admin/ai-utilities",createAdminAIUtilityRouter({authenticate:identityRuntime.authenticate,utilityService:aiUtilityService,logger}));
  api.use("/ai/utilities",createChatAIUtilityRouter({authenticate:identityRuntime.authenticate,utilityService:chatAIUtilityService,promptOptimizerService}));
  api.use("/ai/google-models",createGoogleAIModelRouter({authenticate:identityRuntime.authenticate}));
  api.use("/ai/tts",createGeminiTtsRouter({authenticate:identityRuntime.authenticate}));
  try {
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const taskCollections=createTaskCollectionRuntime({supabase,authenticate:identityRuntime.authenticate,authorizationService:identityRuntime.authorizationService,mainAIService,progressService:aiProgressService,logger});
   api.use("/task-collections",taskCollections.router);
   logger?.info?.("task_collections.runtime.ready");
  } catch(error) {
   logger?.warn?.("task_collections.runtime.disabled",{code:error?.code||"TASK_COLLECTIONS_RUNTIME_DISABLED"});
   api.use("/task-collections",(_req,res)=>res.status(503).json({
    success:false,code:"TASK_COLLECTIONS_UNAVAILABLE",
    message:"Task Collections are temporarily unavailable because Supabase PostgreSQL is not connected or the task_collections table is not installed."
   }));
  }
  try {
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const classification=createClassificationRuntime({supabase,authenticate:identityRuntime.authenticate,mainAIService,progressService:aiProgressService,logger});
   api.use("/classifications",classification.router);
   logger?.info?.("classification_management.runtime.ready");
  } catch(error) {
   const failureCode=error?.code||"CLASSIFICATION_RUNTIME_DISABLED";
   logger?.warn?.("classification_management.runtime.disabled",{
    code:failureCode,
    message:error?.message||"Classification runtime initialization failed."
   });
   api.use("/classifications",(_req,res)=>res.status(503).json({
    success:false,
    code:failureCode==="SUPABASE_UNAVAILABLE"?"CLASSIFICATION_DATABASE_UNAVAILABLE":"CLASSIFICATION_RUNTIME_INIT_FAILED",
    message:failureCode==="SUPABASE_UNAVAILABLE"
     ?"Classification database is not connected. Check the Supabase connection status in /health and backend database startup logs."
     :"Classification API could not initialize. Check the backend log entry classification_management.runtime.disabled."
   }));
  }
  api.use("/auth",identityRuntime.router);
  if(identityRuntime.authorizationRouter)api.use("/authorization",identityRuntime.authorizationRouter);
  if(identityRuntime.adminUsersRouter)api.use("/admin",identityRuntime.adminUsersRouter);
  if(identityRuntime.adminWorkspacesRouter)api.use("/admin/workspaces",identityRuntime.adminWorkspacesRouter);
 }else{
  // Keep authentication URLs discoverable when the identity runtime is unavailable.
  // This returns an actionable 503 instead of a misleading 404 for /api/auth/login.
  api.use("/auth",(_req,res)=>res.status(503).json({
   success:false,
   code:"AUTH_RUNTIME_UNAVAILABLE",
   message:"Login is temporarily unavailable because the authentication runtime did not initialize. Check backend startup logs for identity.runtime.disabled and verify Supabase, Redis and JWT_SECRET configuration."
  }));
  // Keep AI URLs discoverable when auth dependencies are unavailable.
  // Never expose chat without authentication; return an actionable runtime error instead of 404.
  // Register the Chat endpoint explicitly even when auth dependencies are offline.
  // This makes POST /api/ai/chat discoverable and returns a clear runtime error,
  // rather than allowing the request to fall through to the global 404 handler.
  api.use("/user-settings",(_req,res)=>res.status(503).json({success:false,code:"USER_SETTINGS_AUTH_RUNTIME_UNAVAILABLE",message:"User settings are unavailable until the authentication runtime is ready. Check Supabase, Redis and JWT configuration, then restart backend-new."}));
  api.post("/ai/chat",(_req,res)=>res.status(503).json({
   success:false,
   code:"AI_AUTH_RUNTIME_UNAVAILABLE",
   message:"Chat API is registered, but chat is unavailable until the authentication runtime is ready. Check Neon, Redis and JWT configuration, then restart backend-new."
  }));
  api.use("/ai",(_req,res)=>res.status(503).json({
   success:false,
   code:"AI_AUTH_RUNTIME_UNAVAILABLE",
   message:"AI APIs are not available because the authentication runtime is not ready. Check Neon, Redis and JWT configuration, then restart backend-new."
  }));
  api.use("/database-migration",(_req,res)=>res.status(503).json({success:false,message:"Database migration API is unavailable because authentication runtime is not ready. Check Neon, Redis and JWT configuration, then restart backend-new.",code:"MIGRATION_RUNTIME_UNAVAILABLE"}));
 }
 if (sqliteConnection) {
  const sqliteSources = [];
  for (const item of databaseRuntime?.statuses?.() || []) {
   if (item.id === "sqlite" || item.status !== "CONNECTED") continue;
   try { sqliteSources.push({ id: item.id, sequelize: databaseRuntime.getSequelize(item.id) }); }
   catch (error) { logger?.warn?.("database.sqlite.model_mirror.source_skipped", { databaseId: item.id, code: error?.code || "DATABASE_MODEL_SOURCE_UNAVAILABLE" }); }
  }
  try { installSqliteModelMirror({ sqliteConnection, sequelizeConnections: sqliteSources, logger }); }
  catch (error) { logger?.error?.("database.sqlite.model_mirror.failed", { code: error?.code || "SQLITE_MODEL_MIRROR_FAILED", message: error?.message }); }
 }
 app.use(API_PREFIX,api);
 logger?.debug?.("routes.registered",{prefix:API_PREFIX,encryptionEnabled:config.encryptionEnabled,authenticationEnabled:Boolean(identityRuntime)});
}
