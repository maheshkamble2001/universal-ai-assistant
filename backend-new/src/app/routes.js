import {Router} from "express";
import {DataTypes} from "sequelize";
import {API_PREFIX,HEALTH_PATH,READINESS_PATH} from "../shared/constants/index.js";
import {createReadinessSnapshot} from "../core/health/createReadinessSnapshot.js";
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
import {createZipExtractionUtility} from "../modules/repository-understanding/infrastructure/zipExtractionUtility.js";
import {createRepositoryContentReader} from "../modules/repository-understanding/infrastructure/repositoryContentReader.js";
import {createRepositoryArchiveUnderstandingService} from "../modules/repository-understanding/application/repositoryArchiveUnderstandingService.js";
import {createChatDataRouter} from "../modules/ai/api/createChatDataRouter.js";
import {createChatDataService} from "../modules/ai/application/createChatDataService.js";
import {registerApplicationModels} from "../database/models/registerApplicationModels.js";
import {createMainAIService} from "../modules/ai/application/createMainAIService.js";
import {createKnowledgeAcquisitionAbility} from "../modules/ai/application/createKnowledgeAcquisitionAbility.js";
import {createKnowledgeDraftService} from "../modules/ai/application/createKnowledgeDraftService.js";
import {createIdeaGenerationAbility} from "../modules/ai/application/createIdeaGenerationAbility.js";
import {createProblemSolvingAbility} from "../modules/ai/application/createProblemSolvingAbility.js";
import {createResearchAbility} from "../modules/ai/application/createResearchAbility.js";
import {createCriticalThinkingAbility} from "../modules/ai/application/createCriticalThinkingAbility.js";
import {createGoalPlanningAbility} from "../modules/ai/application/createGoalPlanningAbility.js";
import {createProgressTrackingAbility} from "../modules/ai/application/createProgressTrackingAbility.js";
import {createCommunicationAbility} from "../modules/ai/application/createCommunicationAbility.js";
import {createToolUsageAbility} from "../modules/ai/application/createToolUsageAbility.js";
import {createSelfImprovementEvolutionAbility} from "../modules/ai/application/createSelfImprovementEvolutionAbility.js";
import {createAIProgressService} from "../modules/ai/infrastructure/createAIProgressService.js";
import {createAIOrchestrator} from "../modules/ai/application/createAIOrchestrator.js";
import {createDefaultAIProviderRegistry} from "../modules/ai/infrastructure/createDefaultAIProviderRegistry.js";
import {createGroqAudioTranscriptionUtility} from "../modules/ai/providers/groq/audioTranscriptionUtility.js";
import {createGeminiPromptOptimizerExecutor} from "../modules/ai/application/createGeminiPromptOptimizerExecutor.js";
import {createGeminiTtsRouter} from "../modules/ai/api/createGeminiTtsRouter.js";
import {createGeminiLiveAudioUtility} from "../modules/ai/providers/google-gemini/liveAudioUtility.js";
import {createLiveAudioSessionService} from "../modules/ai/application/createLiveAudioSessionService.js";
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
import {createActivityManagementService} from "../modules/activity-management/application/createActivityManagementService.js";
import {createActivityManagementRouter} from "../modules/activity-management/api/createActivityManagementRouter.js";
import {createStorageDirectoryStructure} from "../modules/storage/infrastructure/directoryStructureManager.js";
import {createServerStorageRouter} from "../modules/storage/api/createServerStorageRouter.js";
import {createUserStorageRouter} from "../modules/storage/api/createUserStorageRouter.js";
import {createStorageRuntime} from "../modules/storage/infrastructure/createStorageRuntime.js";
import {createStorageProvidersRouter} from "../modules/storage/api/createStorageProvidersRouter.js";
import {readAuthCookie} from "../modules/identity/infrastructure/authCookie.js";

export function registerRoutes(app,{logger,config,redis,databaseRuntime,identityRuntime=null,queueManager=null,cacheService=null,workerManager=null,githubRepositoryRuntime=null}){
 const api=Router(),encryption=createTransportEncryption({enabled:config.encryptionEnabled,redis,masterKey:config.encryptionKey,encryptionContext:config.encryptionContext,isProduction:config.isProduction,logger,authenticate:identityRuntime?.authenticate||null});
 const storageRuntime=createStorageRuntime({config,logger});
 let activityService=null;
 let approvalService=null;
 let storageAdminSetting=null;
 if(identityRuntime){
  try{
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const activityModels=registerApplicationModels({neon:supabase,prisma:supabase,supabase});
   activityService=createActivityManagementService({AuditLog:activityModels.supabase.AuditLog,User:activityModels.neon.User,Role:activityModels.neon.Role,logger});
   api.use(activityService.middleware);
   api.use("/admin/activity-management",createActivityManagementRouter({authenticate:identityRuntime.authenticate,service:activityService}));
   logger?.info?.("activity_management.runtime.ready",{storage:"existing_audit_logs"});
  }catch(error){
   logger?.warn?.("activity_management.runtime.disabled",{code:error?.code||"ACTIVITY_RUNTIME_DISABLED",message:error?.message});
  }
 }
 api.post("/crypto/session",(req,res,next)=>{
  if(!identityRuntime)return config.encryptionEnabled
   ?res.status(503).json({success:false,code:"AUTH_RUNTIME_UNAVAILABLE",message:"Encrypted sessions are unavailable until authentication is ready."})
   :encryption.sessionHandler(req,res,next);
  if(req.headers["x-aether-anonymous-session"]==="true")return encryption.sessionHandler(req,res,next);
  const cookieToken=readAuthCookie(req,{isProduction:config.isProduction});
  if(!req.headers.authorization&&!cookieToken)return encryption.sessionHandler(req,res,next);
  return identityRuntime.authenticate(req,res,error=>{
   if(error)return next(error);
   return encryption.sessionHandler(req,res,next);
  }).catch(next);
 });
 if(config.encryptionEnabled&&config.encryptionTestEnabled){
  const decryptPayloadHandler=createDecryptPayloadHandler();
  api.post("/crypto/decrypt",(req,res)=>{
   if(config.isProduction||!req.secure&&req.get("x-forwarded-proto")!=="https"&&config.nodeEnv!=="development")return res.status(400).json({success:false,message:"HTTPS is required for decrypt requests."});
   return decryptPayloadHandler(req,res);
  });
 }
 api.get(HEALTH_PATH,(_req,res)=>res.status(200).json({success:true,status:"alive",mode:"parallel-scaffold",encryptionEnabled:config.encryptionEnabled,authenticationEnabled:Boolean(identityRuntime),databases:databaseRuntime?.statuses?.()||[],timestamp:new Date().toISOString()}));
 api.get(READINESS_PATH,(_req,res)=>{
  const readiness=createReadinessSnapshot(databaseRuntime?.statuses?.()||[]);
  const httpStatus=readiness.ready?200:503;
  return res.status(httpStatus).json({success:readiness.ready,...readiness});
 });
 api.use(encryption.middleware);
 if(config.encryptionTestEnabled&&config.encryptionEnabled){
  api.post("/crypto/test",(req,res)=>res.status(200).json({success:true,data:{backendRequestDecryptionSuccessful:true,backendReceivedMessage:typeof req.body?.message==="string"?req.body.message:null,test:req.body?.test===true,algorithm:"ECDH-P256/HKDF-SHA256/AES-256-GCM",checkedAt:new Date().toISOString()}}));
 }
 if(identityRuntime){
  try{
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const approvals=createApprovalRuntime({supabase,authenticate:identityRuntime.authenticate});
   approvalService=approvals.service;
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
  api.use("/migrations",createMigrationRouter({authenticate:identityRuntime.authenticate,databaseRuntime,historyDatabase:migrationHistoryDatabase,approvalService}));
  api.use("/database-migration",createMigrationRouter({authenticate:identityRuntime.authenticate,databaseRuntime,historyDatabase:migrationHistoryDatabase,approvalService}));
  api.use("/databases",createDatabaseManagementRouter({authenticate:identityRuntime.authenticate,databaseRuntime}));
  api.use("/admin/infrastructure",createInfrastructureRouter({authenticate:identityRuntime.authenticate,redis,config,queueManager,cacheService,workerManager,identityRuntime,getEncryptionSessionStats:encryption.getSessionStats}));
  api.use("/admin/prompt-ai",createPromptProviderSetupRouter({authenticate:identityRuntime.authenticate}));
  // Managed model records and test history belong to Supabase PostgreSQL.
  // Sequelize definitions do not create or alter existing database tables.
  let managedModels=null;
  try {
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   managedModels=registerAIModelManagementModels(supabase);
   logger?.info?.("provider_management.models.ready");
  } catch(error) {
   logger?.warn?.("provider_management.models.disabled",{code:error?.code||"PRISMA_UNAVAILABLE"});
  }
  const credentialResolver=managedModels ? createProviderCredentialResolver({AIProvider:managedModels.AIProvider,AIProviderReportingCredential:managedModels.AIProviderReportingCredential,encryptionKeyring:config.providerCredentialKeyring}) : null;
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
  const usageTrackedAIProviderRegistry=createProviderUsageTrackedRegistry({registry:aiProviderRegistry,telemetry:providerUsageTelemetry,activityService,logger});
  const getHealthExecutionStatus=typeof queueManager?.getProviderHealthExecutionStatus==="function" ? ()=>queueManager.getProviderHealthExecutionStatus() : null;
  let providerHealthMonitor=null;
  if(managedModels) {
   try {
    // Keep health history available to routing even when Redis is unavailable
    // and recurring health-check jobs cannot be scheduled.
    providerHealthMonitor=createProviderHealthMonitor({
     registry:aiProviderRegistry,
     models:managedModels,
     logger,
     cooldownMs:config.providerHealthCheckIntervalMs
    });
   } catch(error) {
    logger?.warn?.("provider.health.monitor.disabled",{
     code:error?.code||"PROVIDER_HEALTH_MONITOR_INIT_FAILED",message:error?.message
    });
   }
  }
  // Recurring provider checks are isolated on their own BullMQ queue. If Redis
  // is unavailable, the API can still consult the latest persisted health history.
  if(managedModels && providerHealthMonitor && queueManager && workerManager) {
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
  } else {
   logger?.info?.("provider.health.scheduler.unavailable",{
    reason:!managedModels?"MANAGED_MODELS_UNAVAILABLE":!queueManager?"REDIS_QUEUE_UNAVAILABLE":!workerManager?"QUEUE_WORKER_UNAVAILABLE":"HEALTH_MONITOR_UNAVAILABLE"
   });
  }
  const runtimeModelMapping=managedModels
   ? createManagedRuntimeModelMapping({models:managedModels,runtimeRegistry:aiProviderRegistry})
   : null;
  const resolveEligibleAIModels=()=>runtimeModelMapping
   ? runtimeModelMapping.resolveEligibleModels()
   : Promise.resolve([]);
  const resolveUnhealthyAIProviders=providerHealthMonitor
   ? (candidates)=>providerHealthMonitor.getUnhealthyProviders(candidates)
   : null;
  const aiOrchestrator=createAIOrchestrator({
   registry:usageTrackedAIProviderRegistry,
   resolveEligibleModels:resolveEligibleAIModels,
   resolveUnhealthyProviders:resolveUnhealthyAIProviders,
   logger
  });
  api.use("/admin/ai-providers",createAIProviderRegistryRouter({authenticate:identityRuntime.authenticate,registry:aiProviderRegistry,managedModels,credentialResolver}));
  if(managedModels) {
   api.use("/admin/provider-management/models",createManagedAIModelsRouter({authenticate:identityRuntime.authenticate,models:managedModels,encryptionKeyring:config.providerCredentialKeyring,auditLogger:providerActivationAudit?.record||null,auditModel:providerActivationAudit?.AuditLog||null,approvalService,getHealthExecutionStatus,usageTelemetry:providerUsageTelemetry,runtimeMapping:runtimeModelMapping,quotaService:providerQuotaService,runtimeRegistry:aiProviderRegistry,logger}));
  } else {
   api.use("/admin/provider-management/models",(_req,res)=>res.status(503).json({
    success:false,code:"MANAGED_AI_MODELS_UNAVAILABLE",
    message:"Managed AI Models are temporarily unavailable because Supabase PostgreSQL is not connected."
   }));
  }
  api.use("/admin/provider-management",createProviderManagementRouter({authenticate:identityRuntime.authenticate,usageTelemetry:providerUsageTelemetry}));
  // Provider Registry uses the shared Supabase PostgreSQL database. It is mounted
  // only when its Supabase model registration is available; other APIs keep running.
  try {
   const providerModels=registerProviderRegistryModels(databaseRuntime.getSequelize("supabase"));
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
    message:"Provider Registry is temporarily unavailable because Supabase PostgreSQL is not connected."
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
  const groqAudioTranscriptionUtility=createGroqAudioTranscriptionUtility({credentialResolver,onRateLimitHeaders:providerRateLimitTelemetry?.record});
  const geminiLiveAudioUtility=createGeminiLiveAudioUtility({credentialResolver});
  const mainAIService=createMainAIService({promptOptimizerService,credentialResolver,orchestrator:aiOrchestrator,activityService,audioTranscriptionUtility:groqAudioTranscriptionUtility,liveAudioUtility:geminiLiveAudioUtility});
  const liveAudioSessionService=createLiveAudioSessionService({mainAIService});
  const knowledgeAcquisitionAbility=createKnowledgeAcquisitionAbility({mainAIService});
  const ideaGenerationAbility=createIdeaGenerationAbility({mainAIService});
  const problemSolvingAbility=createProblemSolvingAbility({mainAIService});
  const researchAbility=createResearchAbility({mainAIService});
  const criticalThinkingAbility=createCriticalThinkingAbility({mainAIService});
  const goalPlanningAbility=createGoalPlanningAbility({mainAIService});
  const progressTrackingAbility=createProgressTrackingAbility({mainAIService});
  const communicationAbility=createCommunicationAbility({mainAIService});
  const toolUsageAbility=createToolUsageAbility({mainAIService});
  const selfImprovementEvolutionAbility=createSelfImprovementEvolutionAbility({mainAIService});
  const knowledgeDraftService=approvalService ? createKnowledgeDraftService({approvalService}) : null;
  const mainAITaskExecutor=createMainAITaskExecutor({mainAIService});
  const aiUtilityService=createAIUtilityService({taskExecutor:mainAITaskExecutor});
  const chatAITaskExecutor=createChatAIDynamicTaskExecutor({fallbackExecutor:mainAITaskExecutor,registry:usageTrackedAIProviderRegistry,telemetry:providerUsageTelemetry,promptOptimizerService,activityService,enabled:config.chatAIDynamicModelSelection});
  const chatAIUtilityService=createAIUtilityService({taskExecutor:chatAITaskExecutor,activityService});
  let chatDataService=null;
  try {
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const Conversation=supabase.models.Conversation||supabase.define("Conversation",{
    id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true},
    user_id:{type:DataTypes.INTEGER,allowNull:false},
    title:{type:DataTypes.TEXT,allowNull:false,defaultValue:"New Chat"},
    created_at:{type:DataTypes.TEXT,allowNull:false},
    updated_at:{type:DataTypes.TEXT,allowNull:false},
    profile_id:{type:DataTypes.INTEGER,allowNull:true}
   },{tableName:"conversations",timestamps:false,freezeTableName:true});
   const Message=supabase.models.Message||supabase.define("Message",{
    id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true},
    conversation_id:{type:DataTypes.INTEGER,allowNull:false},
    role:{type:DataTypes.TEXT,allowNull:false},
    content:{type:DataTypes.TEXT,allowNull:false},
    provider:{type:DataTypes.TEXT,allowNull:true},
    model:{type:DataTypes.TEXT,allowNull:true},
    created_at:{type:DataTypes.TEXT,allowNull:false}
   },{tableName:"messages",timestamps:false,freezeTableName:true});
   if(!Conversation.associations.messages)Conversation.hasMany(Message,{foreignKey:"conversation_id",as:"messages"});
   if(!Message.associations.conversation)Message.belongsTo(Conversation,{foreignKey:"conversation_id",as:"conversation"});

   let chatModels={supabase:{Conversation,Message}};
   chatModels=registerApplicationModels({neon:supabase,prisma:supabase,supabase});
   chatDataService=createChatDataService({models:chatModels,activityService});
   api.use("/ai",createChatDataRouter({authenticate:identityRuntime.authenticate,chatDataService}));
   logger?.info?.("chat_data.conversations.runtime.ready");
   logger?.info?.("chat_data.profiles.runtime.ready");
  } catch(error) {
   logger?.warn?.("chat_data.runtime.disabled",{code:error?.code||"CHAT_DATA_RUNTIME_DISABLED",message:error?.message});
   api.use("/ai/profiles",(_req,res)=>res.status(503).json({
    success:false,code:"AI_PROFILES_UNAVAILABLE",
    message:"AI Profiles are temporarily unavailable because the Supabase PostgreSQL database is unavailable."
   }));
   api.use("/ai/conversations",(_req,res)=>res.status(503).json({
    success:false,code:"CHAT_CONVERSATIONS_UNAVAILABLE",
    message:"Chat history is temporarily unavailable because the Supabase chat database could not initialize."
   }));
  }

  // User Settings initialization is independent from Chat Data availability.
  try {
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const userSettingsModels=registerApplicationModels({
    neon:supabase,
    prisma:supabase,
    supabase
   });
   storageAdminSetting=userSettingsModels.supabase.AdminSetting;
   const userSettings=createUserSettingsRuntime({models:userSettingsModels.supabase,authenticate:identityRuntime.authenticate});
   api.use("/user-settings",userSettings.router);
   logger?.info?.("user_settings.runtime.ready");
  } catch(userSettingsError) {
   logger?.warn?.("user_settings.runtime.disabled",{code:userSettingsError?.code||"USER_SETTINGS_RUNTIME_INIT_FAILED",message:userSettingsError?.message});
   api.use("/user-settings",(_req,res)=>res.status(503).json({
    success:false,code:"USER_SETTINGS_RUNTIME_INIT_FAILED",
    message:"User Settings could not initialize. Check database connectivity and backend startup logs."
   }));
  }
  const repositoryArchiveUnderstandingService=createRepositoryArchiveUnderstandingService({
   zipExtractionUtility:createZipExtractionUtility(),
   contentReader:createRepositoryContentReader({limits:{maxTotalTextCharacters:90_000}}),
  });
  api.use("/ai",createMainAIRouter({authenticate:identityRuntime.authenticate,mainAIService,chatAIUtilityService,progressService:aiProgressService,chatDataService,activityService,serverStorageRoot:config.serverStorageRoot,providerManager:storageRuntime.providerManager,knowledgeAcquisitionAbility,knowledgeDraftService,ideaGenerationAbility,problemSolvingAbility,researchAbility,criticalThinkingAbility,goalPlanningAbility,progressTrackingAbility,communicationAbility,toolUsageAbility,selfImprovementEvolutionAbility,liveAudioSessionService,repositoryArchiveUnderstandingService,githubRepositoryRuntime}));
  api.use("/admin/ai-utilities",createAdminAIUtilityRouter({authenticate:identityRuntime.authenticate,utilityService:aiUtilityService,logger}));
  api.use("/ai/utilities",createChatAIUtilityRouter({authenticate:identityRuntime.authenticate,utilityService:chatAIUtilityService,promptOptimizerService}));
  api.use("/ai/google-models",createGoogleAIModelRouter({authenticate:identityRuntime.authenticate}));
  api.use("/ai/tts",createGeminiTtsRouter({authenticate:identityRuntime.authenticate}));
  try {
   const supabase=databaseRuntime?.getSequelize?.("supabase");
   if(!supabase)throw Object.assign(new Error("Supabase is unavailable."),{code:"SUPABASE_UNAVAILABLE"});
   const userDirectory={findActiveById:async(userId)=>{const user=await identityRuntime.models.User.findByPk(userId,{attributes:["id","is_active"],raw:true});return user&& (user.is_active===true||user.is_active===1||user.is_active==="1")?user:null;}};
   const taskCollections=createTaskCollectionRuntime({supabase,authenticate:identityRuntime.authenticate,userDirectory,User:identityRuntime.models.User,authorizationService:identityRuntime.authorizationService,mainAIService,optionalAbilities:{11:knowledgeAcquisitionAbility,12:ideaGenerationAbility,13:problemSolvingAbility,14:researchAbility,15:criticalThinkingAbility,16:goalPlanningAbility,17:progressTrackingAbility,18:communicationAbility,19:toolUsageAbility,20:selfImprovementEvolutionAbility},aiProviderRegistry,runtimeModelMapping,progressService:aiProgressService,activityService,logger,storageProviderManager:storageRuntime.providerManager,approvalService});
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
   const classification=createClassificationRuntime({supabase,authenticate:identityRuntime.authenticate,mainAIService,progressService:aiProgressService,activityService,logger});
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
  if(storageAdminSetting){
   void storageAdminSetting.findByPk("storage.routing").then((row)=>{
    if(!row?.setting_value)return;
    const saved=JSON.parse(row.setting_value);
    storageRuntime.providerManager.updateRoutingConfiguration(saved);
    logger?.info?.("storage.routing.loaded",{defaultProviderId:saved.defaultProviderId});
   }).catch(error=>logger?.warn?.("storage.routing.load_failed",{code:error?.code||"STORAGE_ROUTING_LOAD_FAILED"}));
  }
  api.use("/storage/providers",createStorageProvidersRouter({authenticate:identityRuntime.authenticate,storageRuntime,AdminSetting:storageAdminSetting,approvalService}));
  logger?.info?.("storage.providers.runtime.ready",{providers:storageRuntime.listProviders().map(provider=>provider.id)});
  if(config.serverStorageRoot){
   api.use("/storage",createServerStorageRouter({authenticate:identityRuntime.authenticate,rootPath:config.serverStorageRoot,logger}));
   void createStorageDirectoryStructure({rootPath:config.serverStorageRoot})
    .then(result=>logger?.info?.("storage.server_provider.ready",{ensuredDirectories:result.ensuredCount}))
    .catch(error=>logger?.warn?.("storage.server_provider.disabled",{code:error?.code||"SERVER_STORAGE_INIT_FAILED",message:error?.message}));
  }
  api.use("/storage/user",createUserStorageRouter({
   authenticate:identityRuntime.authenticate,
   providerManager:storageRuntime.providerManager,
   tempRoot:config.storageTempRoot,
   logger
  }));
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
   message:"Chat API is registered, but chat is unavailable until the authentication runtime is ready. Check Supabase, Redis and JWT configuration, then restart backend-new."
  }));
  api.use("/ai",(_req,res)=>res.status(503).json({
   success:false,
   code:"AI_AUTH_RUNTIME_UNAVAILABLE",
   message:"AI APIs are not available because the authentication runtime is not ready. Check Supabase, Redis and JWT configuration, then restart backend-new."
  }));
  api.use("/database-migration",(_req,res)=>res.status(503).json({success:false,message:"Database migration API is unavailable because authentication runtime is not ready. Check Supabase, Redis and JWT configuration, then restart backend-new.",code:"MIGRATION_RUNTIME_UNAVAILABLE"}));
 }
 app.use(API_PREFIX,api);
 logger?.debug?.("routes.registered",{prefix:API_PREFIX,encryptionEnabled:config.encryptionEnabled,authenticationEnabled:Boolean(identityRuntime)});
}
