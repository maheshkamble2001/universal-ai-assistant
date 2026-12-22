import {DataTypes} from "sequelize";
import {createMigrationPlan} from "../migrations/migrationPlanner.js";
import {executeMigrationPlan} from "../migrations/migrationExecutor.js";
import {requireMasterAdmin} from "../../authorization/domain/rolePolicy.js";
import {createMigrationHistoryRepository} from "../migrations/migrationHistoryRepository.js";
import {mapSqliteType,normalizeSqliteDefault} from "../migrations/migrationSchemaBuilder.js";
const ALLOWED_DATABASES=new Set(["neon","prisma","supabase"]);
const LEGACY_DATABASES=new Set(["sqlite","neon","prisma","supabase","prisma-postgres","supabase-postgres"]);
const MIGRATION_APPROVAL_TYPE="DATABASE_MIGRATION";
const MIGRATION_APPROVAL_ACTOR=Object.freeze({type:"SYSTEM_SERVICE",id:"database-migration"});
function createMigrationApprovalEnvelope(plan){
 const stablePlan=JSON.parse(JSON.stringify(plan));
 delete stablePlan.createdAt;
 return {
  requestType:MIGRATION_APPROVAL_TYPE,
  target:{sourceId:plan.source.id,targetId:plan.target.id},
  action:{operation:"EXECUTE_DATABASE_MIGRATION"},
  plan:{migrationPlan:stablePlan},
  planVersion:1,
  riskLevel:"HIGH",
  requiredPermissions:["database.migration.execute"]
 };
}

function canonicalDatabaseId(value){const id=String(value||"").toLowerCase();return id==="prisma-postgres"?"prisma":id==="supabase-postgres"?"supabase":id;}
function fail(res,status,message,code,details){return res.status(status).json({success:false,message,code,...(details?{details}:{})});}
function writeSse(res,event,payload){if(res.destroyed||res.writableEnded)return;res.write("event: "+event+"\ndata: "+JSON.stringify(payload)+"\n\n");}
function startSse(res){res.status(200);res.set({"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-cache, no-transform","Connection":"keep-alive","X-Accel-Buffering":"no"});res.flushHeaders?.();}
async function inspect(sequelize){
 const [tableRows]=await sequelize.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name <> 'SequelizeMeta' ORDER BY table_name");
 const tables=[];
 for(const row of tableRows){
  const [columns]=await sequelize.query("SELECT column_name AS name,data_type AS \"dataType\",is_nullable='YES' AS nullable,column_default AS \"defaultValue\",is_identity AS \"isIdentity\",character_maximum_length AS \"characterLength\",numeric_precision AS \"numericPrecision\",numeric_scale AS \"numericScale\" FROM information_schema.columns WHERE table_schema='public' AND table_name=$tableName ORDER BY ordinal_position",{bind:{tableName:row.table_name}});
  const [keys]=await sequelize.query("SELECT kcu.column_name AS name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name=kcu.constraint_name AND tc.table_schema=kcu.table_schema AND tc.table_name=kcu.table_name WHERE tc.constraint_type='PRIMARY KEY' AND tc.table_schema='public' AND tc.table_name=$tableName ORDER BY kcu.ordinal_position",{bind:{tableName:row.table_name}});
  tables.push({name:row.table_name,columns,primaryKey:keys.map(key=>key.name)});
 }
 return tables;
}

const SQLITE_FK_ACTIONS=new Set(["NO ACTION","RESTRICT","SET NULL","SET DEFAULT","CASCADE"]);
function sqliteQuote(name){return '"'+String(name).replace(/"/g,'""')+'"';}
export function inspectSqliteDetailed(adapter){
 const tableRows=adapter.query("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
 const tables=tableRows.map(({name,sql})=>{
  const quoted=sqliteQuote(name);
  const rawColumns=adapter.query(`PRAGMA table_xinfo(${quoted})`);
  const rawIndexes=adapter.query(`PRAGMA index_list(${quoted})`);
  const unsupportedFeatures=[];
  if(/^\s*CREATE\s+VIRTUAL\s+TABLE/i.test(String(sql||"")))unsupportedFeatures.push("VIRTUAL_TABLE");
  if(rawColumns.some(column=>Number(column.hidden||0)!==0))unsupportedFeatures.push("GENERATED_OR_HIDDEN_COLUMNS");
  const columns=rawColumns.filter(column=>Number(column.hidden||0)===0).map(column=>({
   name:column.name,sourceType:column.type||"",targetType:mapSqliteTypeForInspection(column.type),
   dataType:mapSqliteTypeForInspection(column.type),nullable:column.notnull!==1&&column.pk===0,
   primaryKeyPosition:Number(column.pk||0),primaryKey:Number(column.pk||0)>0,
   isIdentity:Number(column.pk||0)>0&&/^INTEGER$/i.test(String(column.type||""))&&(/AUTOINCREMENT/i.test(String(sql||""))||!String(sql||"").includes("WITHOUT ROWID")),
   characterLength:null,numericPrecision:null,numericScale:null,
   defaultValue:normalizeSqliteDefault(column.type,column.dflt_value),
  }));
  const foreignKeys=adapter.query(`PRAGMA foreign_key_list(${quoted})`).map(fk=>{
   const targetColumns=adapter.query(`PRAGMA table_info(${sqliteQuote(fk.table)})`).filter(column=>Number(column.pk||0)>0).sort((a,b)=>Number(a.pk)-Number(b.pk));
   const onUpdate=String(fk.on_update||"NO ACTION").toUpperCase(),onDelete=String(fk.on_delete||"NO ACTION").toUpperCase();
   return {id:fk.id,sequence:fk.seq,from:fk.from,table:fk.table,to:fk.to||targetColumns[Number(fk.seq)]?.name||fk.from,onUpdate:SQLITE_FK_ACTIONS.has(onUpdate)?onUpdate:"NO ACTION",onDelete:SQLITE_FK_ACTIONS.has(onDelete)?onDelete:"NO ACTION"};
  });
  const indexes=rawIndexes.filter(index=>index.origin!=="pk").map(index=>{
   const indexColumns=adapter.query(`PRAGMA index_info(${sqliteQuote(index.name)})`);
   if(indexColumns.some(column=>!column.name))unsupportedFeatures.push("EXPRESSION_INDEX");
   const indexSql=adapter.query("SELECT sql FROM sqlite_master WHERE type='index' AND name=?",{method:"get",params:[index.name]})?.sql||"";
   const whereMatch=Number(index.partial||0)===1?String(indexSql).match(/\bWHERE\b([\s\S]+)$/i):null;
   if(Number(index.partial||0)===1&&!whereMatch)unsupportedFeatures.push("PARTIAL_INDEX_PREDICATE");
   return {name:index.name,unique:Boolean(index.unique),columns:indexColumns.map(column=>column.name).filter(Boolean),where:whereMatch?whereMatch[1].trim().replace(/;\s*$/,""):null};
  });
  const primary=columns.filter(column=>column.primaryKeyPosition>0);
  const autoIncrement=/AUTOINCREMENT/i.test(String(sql||""))||(primary.length===1&&/^INTEGER$/i.test(primary[0].sourceType));
  const rowCount=Number(adapter.query(`SELECT COUNT(*) AS count FROM ${quoted}`,{method:"get"})?.count||0);
  return {name,schema:"main",columns,primaryKey:primary.sort((a,b)=>a.primaryKeyPosition-b.primaryKeyPosition).map(column=>column.name),foreignKeys,indexes,autoIncrement,unsupportedFeatures:[...new Set(unsupportedFeatures)],sourceSql:sql||null,rowCount};
 });
 return {source:"sqlite",engine:"SQLITE",tableCount:tables.length,totalRows:tables.reduce((sum,table)=>sum+table.rowCount,0),compatibility:{supported:tables.every(table=>table.unsupportedFeatures.length===0),unsupportedFeatureCount:tables.reduce((sum,table)=>sum+table.unsupportedFeatures.length,0)},tables};
}
const mapSqliteTypeForInspection=mapSqliteType;

function createSqliteMigrationSource(adapter){
 const quoteIdentifier=name=>'"'+String(name).replace(/"/g,'""')+'"';
 return {
  getQueryInterface(){return {queryGenerator:{quoteIdentifier}};},
  async transaction(_options,callback){return callback({readOnly:true,dialect:"sqlite"});},
  async query(sql,{replacements={},transaction:_transaction}={}){
   const match=sql.match(/^SELECT \* FROM "((?:""|[^"])*)" ORDER BY (.+) LIMIT :limit OFFSET :offset$/s);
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
export function createMigrationController({databaseRuntime,historyDatabase=null,approvalService=null}={}){
 if(!databaseRuntime)throw new TypeError("Database runtime is required.");
 const historyRepository=historyDatabase?createMigrationHistoryRepository({sequelize:historyDatabase}):null;
 async function buildPlan(body,{allowSqliteSource=false}={}){
  const {sourceId,targetId,selectedTables,columnMappings={},relationships=[],dependencies=[],conflictPolicy="FAIL_IF_EXISTS"}=body||{};
  const validSource=(allowSqliteSource&&sourceId==="sqlite")||ALLOWED_DATABASES.has(sourceId);
  if(!validSource||!ALLOWED_DATABASES.has(targetId))throw Object.assign(new Error("SQLite, Neon, Prisma and Supabase are supported migration sources; only Neon, Prisma and Supabase are valid destinations."),{code:"MIGRATION_DATABASE_INVALID"});
  const targetDb=databaseRuntime.getSequelize(targetId);
  let sourceDb,sourceTables,sourceType;
  if(sourceId==="sqlite"){
   const adapter=databaseRuntime.getAdapter("sqlite");
   sourceTables=inspectSqliteDetailed(adapter).tables;
   sourceDb=createSqliteMigrationSource(adapter);
   sourceType="sqlite";
  }else{
   sourceDb=databaseRuntime.getSequelize(sourceId);
   sourceTables=await inspect(sourceDb);
   sourceType="postgres";
  }
  const targetTables=await inspect(targetDb);
  const inspectedRelationships=sourceId==="sqlite"?sourceTables.flatMap(table=>(table.foreignKeys||[]).map(foreignKey=>({sourceTable:table.name,targetTable:foreignKey.table,sourceColumn:foreignKey.from,targetColumn:foreignKey.to,kind:"SQLITE_FOREIGN_KEY",onUpdate:foreignKey.onUpdate,onDelete:foreignKey.onDelete}))):[];
  return {sourceDb,targetDb,plan:createMigrationPlan({source:{id:sourceId,type:sourceType,role:sourceId==="sqlite"?"backup":undefined},target:{id:targetId,type:"postgres"},sourceTables,targetTables,selectedTables,columnMappings,relationships:[...relationships,...inspectedRelationships],dependencies,conflictPolicy})};
 }
 function respondError(res,error,defaultCode){
  const status=Number(error?.statusCode)||(error.code==="MIGRATION_CANCELLED"?409:error.code?.startsWith("MIGRATION_")||error.code==="MIGRATION_DATABASE_INVALID"?400:error.code==="DATABASE_UNAVAILABLE"?503:500);
  return fail(res,status,status===500?"Database migration operation failed.":error.message,error.code||defaultCode,(error.migrationReport?{...(error.details||{}),migrationReport:error.migrationReport}:error.details));
 }
 async function beginApprovedMigration(approvalRequestId,plan,actor){
  if(!approvalService)throw Object.assign(new Error("Database migration approvals are unavailable."),{code:"APPROVALS_UNAVAILABLE",statusCode:503});
  const envelope=createMigrationApprovalEnvelope(plan);
  if(typeof approvalRequestId!=="string"||!approvalRequestId.trim()){
   const request=await approvalService.submit({...envelope,expiresInMinutes:60},actor);
   return {requestId:request.requestId,created:true,request};
  }
  await approvalService.authorizeExecution(approvalRequestId,envelope,MIGRATION_APPROVAL_ACTOR);
  await approvalService.startExecution(approvalRequestId,MIGRATION_APPROVAL_ACTOR);
  return {requestId:approvalRequestId,created:false};
 }
 async function finishApprovedMigration(approvalRequestId,outcome){
  if(!approvalRequestId||!approvalService)return;
  await approvalService.completeExecution(approvalRequestId,outcome,MIGRATION_APPROVAL_ACTOR);
 }
 return Object.freeze({
  async legacyConnections(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   const statuses=new Map(databaseRuntime.statuses().map(item=>[item.id,item]));
   const cloud=["neon","prisma","supabase"].map(id=>({id,name:id==="neon"?"Neon PostgreSQL":id==="prisma"?"Prisma PostgreSQL":"Supabase PostgreSQL",engine:"POSTGRESQL",configured:Boolean(statuses.get(id)),status:statuses.get(id)?.status||"NOT_CONFIGURED",canRead:true,canWrite:true}));
   return res.status(200).json({success:true,data:[{id:"sqlite",name:"SQLite Backup",engine:"SQLITE",configured:Boolean(statuses.get("sqlite")),status:statuses.get("sqlite")?.status||"NOT_CONFIGURED",role:"BACKUP_SOURCE_ONLY",canRead:true,canWrite:false},...cloud]});
  },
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
  async legacyColumns(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   const databaseId=canonicalDatabaseId(req.params.databaseId),schema=String(req.params.schema||""),table=String(req.params.table||"");
   if(!LEGACY_DATABASES.has(databaseId))return fail(res,400,"Unknown database provider.","MIGRATION_DATABASE_INVALID");
   if(!schema||schema.length>63||!table||table.length>63||schema.includes("\\0")||table.includes("\\0"))return fail(res,400,"Invalid schema or table name.","MIGRATION_IDENTIFIER_INVALID");
   try{
    if(databaseId==="sqlite"){
     if(schema!=="main")return fail(res,400,"Only the SQLite main schema is supported.","MIGRATION_SCHEMA_INVALID");
     const adapter=databaseRuntime.getAdapter("sqlite");
     const exists=adapter.query("SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name=?",{method:"get",params:[table]});
     if(!exists)return fail(res,404,"Table not found.","MIGRATION_TABLE_NOT_FOUND");
     const columns=adapter.query(`PRAGMA table_info("${table.replace(/"/g,'""')}")`);
     return res.status(200).json({success:true,data:columns.map(column=>({name:column.name,dataType:column.type||"BLOB",nullable:column.notnull!==1,primaryKey:Number(column.pk)>0,defaultValue:column.dflt_value}))});
    }
    if(!ALLOWED_DATABASES.has(databaseId))return fail(res,400,"Unknown database provider.","MIGRATION_DATABASE_INVALID");
    const sequelize=databaseRuntime.getSequelize(databaseId);
    const [rows]=await sequelize.query("SELECT c.column_name AS name,c.data_type AS \"dataType\",c.is_nullable='YES' AS nullable,c.column_default AS \"defaultValue\",CASE WHEN pk.column_name IS NULL THEN false ELSE true END AS \"primaryKey\" FROM information_schema.columns c LEFT JOIN (SELECT ku.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage ku ON tc.constraint_name=ku.constraint_name AND tc.table_schema=ku.table_schema AND tc.table_name=ku.table_name WHERE tc.constraint_type='PRIMARY KEY' AND tc.table_schema=$schema AND tc.table_name=$tableName) pk ON pk.column_name=c.column_name WHERE c.table_schema=$schema AND c.table_name=$tableName ORDER BY c.ordinal_position",{bind:{schema,tableName:table}});
    if(!rows.length)return fail(res,404,"Table not found.","MIGRATION_TABLE_NOT_FOUND");
    return res.status(200).json({success:true,data:rows});
   }catch(error){return fail(res,error.code==="DATABASE_UNAVAILABLE"||error.code==="SQLITE_CONNECTION_REQUIRED"?503:500,"Unable to inspect table columns.",error.code||"MIGRATION_COLUMN_INSPECTION_FAILED");}
  },
  async legacyOperation(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   const databaseId=canonicalDatabaseId(req.params.databaseId),input=req.body||{};
   if(databaseId==="sqlite")return fail(res,403,"SQLite Backup is a read-only migration source.","SQLITE_READ_ONLY");
   if(!ALLOWED_DATABASES.has(databaseId))return fail(res,400,"Unknown database provider.","MIGRATION_DATABASE_INVALID");
   const operation=String(input.operation||""),schema=String(input.schema||""),table=String(input.table||"");
   const identifier=value=>typeof value==="string"&&value.length>0&&value.length<=63&&!value.includes("\\0");
   if(!["CREATE_TABLE","DELETE_TABLE","TRUNCATE_TABLE"].includes(operation)||!identifier(schema)||!identifier(table)||["pg_catalog","information_schema"].includes(schema))return fail(res,400,"Invalid table operation or identifier.","DATABASE_OPERATION_INVALID");
   try{
    const sequelize=databaseRuntime.getSequelize(databaseId),queryInterface=sequelize.getQueryInterface();
    const [existingRows]=await sequelize.query("SELECT 1 FROM information_schema.tables WHERE table_schema=$schema AND table_name=$tableName AND table_type='BASE TABLE'",{bind:{schema,tableName:table}});
    const exists=existingRows.length>0;
    if(operation==="CREATE_TABLE"){
     if(exists)return fail(res,409,"Destination table already exists.","TABLE_ALREADY_EXISTS");
     const allowed={TEXT:DataTypes.TEXT,VARCHAR:DataTypes.STRING,INTEGER:DataTypes.INTEGER,BIGINT:DataTypes.BIGINT,NUMERIC:DataTypes.DECIMAL,BOOLEAN:DataTypes.BOOLEAN,DATE:DataTypes.DATE,UUID:DataTypes.UUID,JSONB:DataTypes.JSONB};
     if(!Array.isArray(input.columns)||input.columns.length<1||input.columns.length>50)return fail(res,400,"Create Table requires between 1 and 50 columns.","TABLE_COLUMNS_INVALID");
     const definition={};const seen=new Set();
     for(const column of input.columns){
      const name=column?.name,type=String(column?.dataType||"").toUpperCase();
      if(!identifier(name)||seen.has(name)||!allowed[type])return fail(res,400,"Column names and data types must be valid and unique.","TABLE_COLUMN_INVALID");
      if(column.nullable!==undefined&&typeof column.nullable!=="boolean")return fail(res,400,"Column nullable must be boolean.","TABLE_COLUMN_INVALID");
      if(column.primaryKey!==undefined&&typeof column.primaryKey!=="boolean")return fail(res,400,"Column primaryKey must be boolean.","TABLE_COLUMN_INVALID");
      seen.add(name);definition[name]={type:allowed[type],allowNull:column.nullable!==false,primaryKey:column.primaryKey===true};
     }
     await queryInterface.createTable(table,definition,{schema});
    }else{
     if(!exists)return fail(res,404,"Destination table not found.","MIGRATION_TABLE_NOT_FOUND");
     if(operation==="DELETE_TABLE")await queryInterface.dropTable(table,{schema,cascade:false});
     else await queryInterface.bulkDelete(table,{}, {where:{},truncate:true, cascade:false, restartIdentity:false, schema});
    }
    return res.status(200).json({success:true,message:operation.replaceAll("_"," ")+" completed.",data:{databaseId,schema,table,operation}});
   }catch(error){return fail(res,500,"Database table operation failed.",error.code||"DATABASE_OPERATION_FAILED");}
  },
  async legacyTables(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   const databaseId=canonicalDatabaseId(req.params.databaseId);
   if(!LEGACY_DATABASES.has(databaseId))return fail(res,400,"Unknown database provider.","MIGRATION_DATABASE_INVALID");
   try{
    if(databaseId==="sqlite"){
     const adapter=databaseRuntime.getAdapter("sqlite");
     const rows=adapter.query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
     return res.status(200).json({success:true,data:rows.map(row=>({schema:"main",name:row.name,sourceOnly:true}))});
    }
    const sequelize=databaseRuntime.getSequelize(databaseId);
    const [rows]=await sequelize.query("SELECT table_name AS name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name <> 'SequelizeMeta' ORDER BY table_name");
    return res.status(200).json({success:true,data:{databaseId,tables:rows.map(row=>({schema:"public",name:row.name}))}});
   }catch(error){return fail(res,error.code==="DATABASE_UNAVAILABLE"||error.code==="SQLITE_CONNECTION_REQUIRED"?503:500,"Unable to inspect database tables.",error.code||"MIGRATION_SCHEMA_READ_FAILED");}
  },
  async legacySchema(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   const databaseId=String(req.params.databaseId||"").toLowerCase();
   if(!LEGACY_DATABASES.has(databaseId))return fail(res,400,"Unknown database provider.","MIGRATION_DATABASE_INVALID");
   try{
    if(databaseId==="sqlite"){
     const adapter=databaseRuntime.getAdapter("sqlite");
     const schema=inspectSqliteDetailed(adapter);
     return res.status(200).json({success:true,data:{databaseId,...schema}});
    }
    const sequelize=databaseRuntime.getSequelize(databaseId);
    return res.status(200).json({success:true,data:{databaseId,tables:await inspect(sequelize)}});
   }catch(error){return fail(res,error.code==="DATABASE_UNAVAILABLE"||error.code==="SQLITE_CONNECTION_REQUIRED"?503:500,"Unable to inspect database schema.",error.code||"MIGRATION_SCHEMA_READ_FAILED");}
  },
  async legacyMigrate(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   const targetId=canonicalDatabaseId(req.params.targetId);
   const sourceId=String(req.params.sourceId||"").toLowerCase();
   if(sourceId!=="sqlite"||!ALLOWED_DATABASES.has(targetId))return fail(res,400,"This compatibility endpoint supports SQLite as source and Neon, Prisma or Supabase as destination.","MIGRATION_DATABASE_INVALID");
   let historyId=null,approvalRequestId=null;
   try{
    const {sourceDb,targetDb,plan}=await buildPlan({sourceId,targetId,selectedTables:req.body?.selectedTables,columnMappings:req.body?.columnMappings||{},relationships:req.body?.relationships||[],dependencies:req.body?.dependencies||[],conflictPolicy:"FAIL_IF_EXISTS"},{allowSqliteSource:true});
    const approval=await beginApprovedMigration(req.body?.approvalRequestId,plan,req.auth);
    if(approval.created)return res.status(202).json({success:true,approvalRequired:true,message:"Migration approval request submitted. No database changes were made.",data:{approvalRequestId:approval.requestId,status:approval.request.status,expiresAt:approval.request.expiresAt}});
    approvalRequestId=approval.requestId;
    if(historyRepository){const entry=await historyRepository.create({plan,actorId:req.auth?.userId??req.auth?.id??null});historyId=entry.id;}
    const report=await executeMigrationPlan({source:sourceDb,target:targetDb,plan,batchSize:Number(req.body?.batchSize)||500});
    await finishApprovedMigration(approvalRequestId,"SUCCEEDED");
    if(historyRepository&&historyId){try{await historyRepository.complete(historyId,{status:report.status,report});}catch(error){report.historyPersistenceWarning=error?.code||"MIGRATION_HISTORY_UPDATE_FAILED";}}
    return res.status(200).json({success:true,message:"SQLite data migration completed.",data:report});
   }catch(error){
    if(approvalRequestId){try{await finishApprovedMigration(approvalRequestId,error.code==="MIGRATION_CANCELLED"?"CANCELLED":"FAILED");}catch{/* Preserve migration error. */}}
    if(historyRepository&&historyId){try{await historyRepository.complete(historyId,{status:error.code==="MIGRATION_CANCELLED"?"CANCELLED":"FAILED",report:error.migrationReport||null,errorCode:error.code||"MIGRATION_EXECUTION_FAILED",errorMessage:error.message});}catch{/* Preserve migration error. */}}
    return respondError(res,error,"MIGRATION_EXECUTION_FAILED");
   }
  },
  async preview(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   try{const {plan}=await buildPlan(req.body,{allowSqliteSource:true});return res.status(200).json({success:true,message:"Migration preview generated. No database schema or data was changed.",data:plan});}
   catch(error){console.error("[MIGRATION_PREVIEW_FAILED]",{code:error?.code||null,message:error?.message||"Unknown error",stack:error?.stack||null});return respondError(res,error,"MIGRATION_PREVIEW_FAILED");}
  },
  async execute(req,res){
   if(!requireMasterAdmin(req.auth))return fail(res,403,"Master Admin privileges are required.","FORBIDDEN");
   let historyId=null,approvalRequestId=null;
   try{
    const {planHash,batchSize}=req.body||{};
    if(typeof planHash!=="string"||!/^[a-f0-9]{64}$/.test(planHash))return fail(res,400,"A valid preview planHash is required.","MIGRATION_PLAN_HASH_REQUIRED");
    const {sourceDb,targetDb,plan}=await buildPlan(req.body,{allowSqliteSource:true});
    if(plan.planHash!==planHash)return fail(res,409,"Database schema or migration selection changed after preview. Generate a new preview.","MIGRATION_PLAN_STALE",{currentPlanHash:plan.planHash});
    const approval=await beginApprovedMigration(req.body?.approvalRequestId,plan,req.auth);
    if(approval.created)return res.status(202).json({success:true,approvalRequired:true,message:"Migration approval request submitted. No database changes were made.",data:{approvalRequestId:approval.requestId,status:approval.request.status,expiresAt:approval.request.expiresAt}});
    approvalRequestId=approval.requestId;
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
    await finishApprovedMigration(approvalRequestId,"SUCCEEDED");
    if(historyRepository&&historyId){try{await historyRepository.complete(historyId,{status:report.status,report});}catch(historyError){report.historyPersistenceWarning=historyError?.code||"MIGRATION_HISTORY_UPDATE_FAILED";}}

    if(streamProgress){writeSse(res,"completed",{success:true,data:report});return res.end();}
    return res.status(200).json({success:true,message:"Database migration completed.",data:report});
   }catch(error){if(approvalRequestId){try{await finishApprovedMigration(approvalRequestId,error.code==="MIGRATION_CANCELLED"?"CANCELLED":"FAILED");}catch(approvalError){/* Preserve the original migration failure. */}}if(historyRepository&&historyId){try{await historyRepository.complete(historyId,{status:error.code==="MIGRATION_CANCELLED"?"CANCELLED":"FAILED",report:error.migrationReport||null,errorCode:error.code||"MIGRATION_EXECUTION_FAILED",errorMessage:error.message});}catch(historyError){/* Preserve the original migration failure. */}}if(res.headersSent){writeSse(res,"error",{success:false,message:error.message,code:error.code||"MIGRATION_EXECUTION_FAILED",details:error.migrationReport?{...(error.details||{}),migrationReport:error.migrationReport}:error.details});return res.end();}return respondError(res,error,"MIGRATION_EXECUTION_FAILED");}
  }
 });
}
