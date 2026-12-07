import {createMigrationPlan} from "../migrations/migrationPlanner.js";
import {executeMigrationPlan} from "../migrations/migrationExecutor.js";
import {requireMasterAdmin} from "../../authorization/domain/rolePolicy.js";
import {createMigrationHistoryRepository} from "../migrations/migrationHistoryRepository.js";
const ALLOWED_DATABASES=new Set(["neon","prisma","supabase"]);
const LEGACY_DATABASES=new Set(["sqlite","neon","prisma","supabase"]);
function fail(res,status,message,code,details){return res.status(status).json({success:false,message,code,...(details?{details}:{})});}
function writeSse(res,event,payload){if(res.destroyed||res.writableEnded)return;res.write("event: "+event+"\ndata: "+JSON.stringify(payload)+"\n\n");}
function startSse(res){res.status(200);res.set({"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-cache, no-transform","Connection":"keep-alive","X-Accel-Buffering":"no"});res.flushHeaders?.();}
async function inspect(sequelize){
 const [tableRows]=await sequelize.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name <> 'SequelizeMeta' ORDER BY table_name");
 const tables=[];
 for(const row of tableRows){
  const [columns]=await sequelize.query("SELECT column_name AS name,data_type AS \"dataType\",is_nullable='YES' AS nullable,column_default AS \"defaultValue\",is_identity AS \"isIdentity\",character_maximum_length AS \"characterLength\",numeric_precision AS \"numericPrecision\",numeric_scale AS \"numericScale\" FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",{bind:[row.table_name]});
  const [keys]=await sequelize.query("SELECT kcu.column_name AS name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name=kcu.constraint_name AND tc.table_schema=kcu.table_schema AND tc.table_name=kcu.table_name WHERE tc.constraint_type='PRIMARY KEY' AND tc.table_schema='public' AND tc.table_name=$1 ORDER BY kcu.ordinal_position",{bind:[row.table_name]});
  tables.push({name:row.table_name,columns,primaryKey:keys.map(key=>key.name)});
 }
 return tables;
}

async function inspectSqlite(adapter){
 const tableRows=adapter.query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
 return tableRows.map(({name})=>{
  const escaped=String(name).replace(/"/g,'""');
  const columns=adapter.query(`PRAGMA table_info("${escaped}")`);
  return {name,columns:columns.map(column=>({name:column.name,dataType:column.type||"TEXT",nullable:!column.notnull,defaultValue:column.dflt_value,isIdentity:false})),primaryKey:columns.filter(column=>Number(column.pk)>0).sort((a,b)=>a.pk-b.pk).map(column=>column.name)};
 });
}
function createSqliteMigrationSource(adapter){
 const quoteIdentifier=name=>'"'+String(name).replace(/"/g,'""')+'"';
 return {
  getQueryInterface(){return {queryGenerator:{quoteIdentifier}};},
  async transaction(_options,callback){return callback({readOnly:true,dialect:"sqlite"});},
  async query(sql,{replacements={},transaction:_transaction}={}){
   const match=sql.match(/^SELECT \\* FROM "((?:""|[^"])*)" ORDER BY (.+) LIMIT :limit OFFSET :offset$/s);
   if(!match)throw Object.assign(new Error("Unsupported SQLite migration read query."),{code:"SQLITE_MIGRATION_QUERY_UNSUPPORTED"});
   const table=match[1].replace(/""/g,'"');
   const orderBy=match[2].split(",").map(value=>value.trim()).map(value=>{
    if(!/^"(?:[^"]|"")*"$/.test(value))throw Object.assign(new Error("Unsafe SQLite sort column."),{code:"MIGRATION_IDENTIFIER_INVALID"});
    return value;
   }).join(", ");
   const rows=adapter.query(`SELECT * FROM ${quoteIdentifier(table)} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,{method:"all",params:[Number(replacements.limit),Number(replacements.offset)]});
   return [rows,{}];
  },
 };
}
export function createMigrationController({databaseRuntime,historyDatabase=null}={}){
 if(!databaseRuntime)throw new TypeError("Database runtime is required.");
 const historyRepository=historyDatabase?createMigrationHistoryRepository({sequelize:historyDatabase}):null;
 async function buildPlan(body){
  const {sourceId,targetId,selectedTables,columnMappings={},relationships=[],dependencies=[],conflictPolicy="FAIL_IF_EXISTS"}=body||{};
  const validSource=sourceId==="sqlite"||ALLOWED_DATABASES.has(sourceId);
  if(!validSource||!ALLOWED_DATABASES.has(targetId))throw Object.assign(new Error("SQLite, Neon, Prisma and Supabase are supported migration sources; only Neon, Prisma and Supabase are valid destinations."),{code:"MIGRATION_DATABASE_INVALID"});
  const targetDb=databaseRuntime.getSequelize(targetId);
  let sourceDb,sourceTables,sourceType;
  if(sourceId==="sqlite"){
   const adapter=databaseRuntime.getAdapter("sqlite");
   sourceTables=await inspectSqlite(adapter);
   sourceDb=createSqliteMigrationSource(adapter);
   sourceType="sqlite";
  }else{
   sourceDb=databaseRuntime.getSequelize(sourceId);
   sourceTables=await inspect(sourceDb);
   sourceType="postgres";
  }
  const targetTables=await inspect(targetDb);
  return {sourceDb,targetDb,plan:createMigrationPlan({source:{id:sourceId,type:sourceType,role:sourceId==="sqlite"?"backup":undefined},target:{id:targetId,type:"postgres"},sourceTables,targetTables,selectedTables,columnMappings,relationships,dependencies,conflictPolicy})};
 }
 function respondError(res,error,defaultCode){
  const status=error.code==="MIGRATION_CANCELLED"?409:error.code?.startsWith("MIGRATION_")||error.code==="MIGRATION_DATABASE_INVALID"?400:error.code==="DATABASE_UNAVAILABLE"?503:500;
  return fail(res,status,status===500?"Database migration operation failed.":error.message,error.code||defaultCode,(error.migrationReport?{...(error.details||{}),migrationReport:error.migrationReport}:error.details));
 }
 return Object.freeze({
  async history(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   if(!historyRepository)return fail(res,503,"Migration history storage is unavailable. Supabase must be connected.","MIGRATION_HISTORY_UNAVAILABLE");
   try{
    const page=Math.max(1,Math.min(100000,Number.parseInt(req.query.page,10)||1));
    const limit=Math.max(1,Math.min(100,Number.parseInt(req.query.limit,10)||20));
    const filters={status:req.query.status,sourceId:req.query.sourceId,targetId:req.query.targetId,search:req.query.search};
    const result=await historyRepository.list({page,limit,filters});
    return res.status(200).json({success:true,data:result});
   }catch(error){return fail(res,500,"Unable to load migration history.",error.code||"MIGRATION_HISTORY_READ_FAILED");}
  },
  async historyDetail(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   if(!historyRepository)return fail(res,503,"Migration history storage is unavailable. Supabase must be connected.","MIGRATION_HISTORY_UNAVAILABLE");
   try{
    const item=await historyRepository.get(req.params.migrationId);
    if(!item)return fail(res,404,"Migration history record was not found.","MIGRATION_HISTORY_NOT_FOUND");
    return res.status(200).json({success:true,data:item});
   }catch(error){return fail(res,500,"Unable to load migration history record.",error.code||"MIGRATION_HISTORY_READ_FAILED");}
  },
  async legacyTables(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   const databaseId=String(req.params.databaseId||"").toLowerCase();
   if(!LEGACY_DATABASES.has(databaseId))return fail(res,400,"Unknown database provider.","MIGRATION_DATABASE_INVALID");
   try{
    if(databaseId==="sqlite"){
     const adapter=databaseRuntime.getAdapter("sqlite");
     const rows=adapter.query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
     return res.status(200).json({success:true,data:{databaseId,tables:rows.map(row=>row.name)}});
    }
    const sequelize=databaseRuntime.getSequelize(databaseId);
    const [rows]=await sequelize.query("SELECT table_name AS name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name <> 'SequelizeMeta' ORDER BY table_name");
    return res.status(200).json({success:true,data:{databaseId,tables:rows.map(row=>row.name)}});
   }catch(error){return fail(res,error.code==="DATABASE_UNAVAILABLE"||error.code==="SQLITE_CONNECTION_REQUIRED"?503:500,"Unable to inspect database tables.",error.code||"MIGRATION_SCHEMA_READ_FAILED");}
  },
  async legacySchema(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   const databaseId=String(req.params.databaseId||"").toLowerCase();
   if(!LEGACY_DATABASES.has(databaseId))return fail(res,400,"Unknown database provider.","MIGRATION_DATABASE_INVALID");
   try{
    if(databaseId==="sqlite"){
     const adapter=databaseRuntime.getAdapter("sqlite");
     const tables=adapter.query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
     const schema=tables.map(({name})=>({name,columns:adapter.query(`PRAGMA table_info("${String(name).replace(/"/g,'""')}")`).map(column=>({name:column.name,dataType:column.type,nullable:!column.notnull,defaultValue:column.dflt_value,primaryKey:Boolean(column.pk)}))}));
     return res.status(200).json({success:true,data:{databaseId,tables:schema}});
    }
    const sequelize=databaseRuntime.getSequelize(databaseId);
    return res.status(200).json({success:true,data:{databaseId,tables:await inspect(sequelize)}});
   }catch(error){return fail(res,error.code==="DATABASE_UNAVAILABLE"||error.code==="SQLITE_CONNECTION_REQUIRED"?503:500,"Unable to inspect database schema.",error.code||"MIGRATION_SCHEMA_READ_FAILED");}
  },
  async legacyMigrate(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   const targetId=String(req.params.targetId||"").toLowerCase();
   const sourceId=String(req.params.sourceId||"").toLowerCase();
   if(sourceId!=="sqlite"||!ALLOWED_DATABASES.has(targetId))return fail(res,400,"This compatibility endpoint supports SQLite as source and Neon, Prisma or Supabase as destination.","MIGRATION_DATABASE_INVALID");
   let historyId=null;
   try{
    const {sourceDb,targetDb,plan}=await buildPlan({sourceId,targetId,selectedTables:req.body?.selectedTables,columnMappings:req.body?.columnMappings||{},relationships:req.body?.relationships||[],dependencies:req.body?.dependencies||[],conflictPolicy:"FAIL_IF_EXISTS"});
    if(historyRepository){const entry=await historyRepository.create({plan,actorId:req.auth?.userId??req.auth?.id??null});historyId=entry.id;}
    const report=await executeMigrationPlan({source:sourceDb,target:targetDb,plan,batchSize:Number(req.body?.batchSize)||500});
    if(historyRepository&&historyId){try{await historyRepository.complete(historyId,{status:report.status,report});}catch(error){report.historyPersistenceWarning=error?.code||"MIGRATION_HISTORY_UPDATE_FAILED";}}
    return res.status(200).json({success:true,message:"SQLite data migration completed.",data:report});
   }catch(error){
    if(historyRepository&&historyId){try{await historyRepository.complete(historyId,{status:error.code==="MIGRATION_CANCELLED"?"CANCELLED":"FAILED",report:error.migrationReport||null,errorCode:error.code||"MIGRATION_EXECUTION_FAILED",errorMessage:error.message});}catch{/* Preserve migration error. */}}
    return respondError(res,error,"MIGRATION_EXECUTION_FAILED");
   }
  },
  async preview(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   try{const {plan}=await buildPlan(req.body);return res.status(200).json({success:true,message:"Migration preview generated. No database schema or data was changed.",data:plan});}
   catch(error){return respondError(res,error,"MIGRATION_PREVIEW_FAILED");}
  },
  async execute(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   let historyId=null;
   try{
    const {planHash,batchSize}=req.body||{};
    if(typeof planHash!=="string"||!/^[a-f0-9]{64}$/.test(planHash))return fail(res,400,"A valid preview planHash is required.","MIGRATION_PLAN_HASH_REQUIRED");
    const {sourceDb,targetDb,plan}=await buildPlan(req.body);
    if(plan.planHash!==planHash)return fail(res,409,"Database schema or migration selection changed after preview. Generate a new preview.","MIGRATION_PLAN_STALE",{currentPlanHash:plan.planHash});
    if(historyRepository){
     const entry=await historyRepository.create({plan,actorId:req.auth?.userId??req.auth?.id??null});
     historyId=entry.id;
    }
    const streamProgress=String(req.headers.accept||"").includes("text/event-stream");
    if(streamProgress){startSse(res);writeSse(res,"started",{planId:plan.planId,totalTables:plan.orderedTables.length,batchSize:batchSize||500});}
    const tableProgress=new Map();
    const abortController=new AbortController();
    const handleResponseClose=()=>{if(!res.writableEnded)abortController.abort();};
    res.on("close",handleResponseClose);
    let report;
    try{
     report=await executeMigrationPlan({source:sourceDb,target:targetDb,plan,batchSize,signal:abortController.signal,onProgress:update=>{tableProgress.set(update.table,{rowsRead:update.rowsRead,rowsInserted:update.rowsInserted});if(streamProgress)writeSse(res,update.type==="table_completed"?"table_completed":"progress",{...update,totalTables:plan.orderedTables.length});}});
    }finally{res.off("close",handleResponseClose);}
    report.progressSummary={totalTables:plan.orderedTables.length,completedTables:report.tables.length,totalRowsRead:report.totalRowsRead,totalRowsInserted:report.totalRowsInserted,tables:plan.orderedTables.map(table=>({table,...(tableProgress.get(table)||{rowsRead:0,rowsInserted:0})}))};
    if(historyRepository&&historyId){try{await historyRepository.complete(historyId,{status:report.status,report});}catch(historyError){report.historyPersistenceWarning=historyError?.code||"MIGRATION_HISTORY_UPDATE_FAILED";}}

    if(streamProgress){writeSse(res,"completed",{success:true,data:report});return res.end();}
    return res.status(200).json({success:true,message:"Database migration completed.",data:report});
   }catch(error){if(historyRepository&&historyId){try{await historyRepository.complete(historyId,{status:error.code==="MIGRATION_CANCELLED"?"CANCELLED":"FAILED",report:error.migrationReport||null,errorCode:error.code||"MIGRATION_EXECUTION_FAILED",errorMessage:error.message});}catch(historyError){/* Preserve the original migration failure. */}}if(res.headersSent){writeSse(res,"error",{success:false,message:error.message,code:error.code||"MIGRATION_EXECUTION_FAILED",details:error.migrationReport?{...(error.details||{}),migrationReport:error.migrationReport}:error.details});return res.end();}return respondError(res,error,"MIGRATION_EXECUTION_FAILED");}
  }
 });
}
