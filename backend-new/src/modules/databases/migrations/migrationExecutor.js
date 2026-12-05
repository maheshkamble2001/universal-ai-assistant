const DEFAULT_BATCH_SIZE=500,MAX_BATCH_SIZE=2000;
function fail(message,code,details){throw Object.assign(new Error(message),{code,details});}
function quote(sequelize,name){if(typeof name!=="string"||!name||name.length>128||name.includes("\0"))fail("Unsafe SQL identifier.","MIGRATION_IDENTIFIER_INVALID");return sequelize.getQueryInterface().queryGenerator.quoteIdentifier(name);}
async function countRows(sequelize,table){const [rows]=await sequelize.query("SELECT COUNT(*) AS row_count FROM "+quote(sequelize,table));return Number(rows?.[0]?.row_count??0);}
async function readBatch(source,table,primaryKey,limit,offset){const order=" ORDER BY "+primaryKey.map(name=>quote(source,name)).join(", "),sql="SELECT * FROM "+quote(source,table)+order+" LIMIT :limit OFFSET :offset";const [rows]=await source.query(sql,{replacements:{limit,offset}});return rows;}
export async function executeMigrationPlan({source,target,plan,batchSize=DEFAULT_BATCH_SIZE,onProgress=()=>{}}={}){
 if(!source||!target||!plan)fail("Source, destination and migration plan are required.","MIGRATION_EXECUTION_INPUT_REQUIRED");
 if(source===target||plan.source?.id===plan.target?.id)fail("Source and destination must differ.","MIGRATION_SAME_DATABASE");
 if(plan.conflictPolicy!=="FAIL_IF_EXISTS")fail("Only FAIL_IF_EXISTS is supported by this executor.","MIGRATION_CONFLICT_POLICY_UNSUPPORTED");
 if(!Number.isSafeInteger(batchSize)||batchSize<1||batchSize>MAX_BATCH_SIZE)fail("Batch size must be between 1 and 2000.","MIGRATION_BATCH_SIZE_INVALID");
 const tablePlans=new Map(plan.tables.map(table=>[table.name,table]));
 const report={planId:plan.planId,planHash:plan.planHash,status:"RUNNING",startedAt:new Date().toISOString(),completedAt:null,tables:[],totalRowsRead:0,totalRowsInserted:0};
 try{
  await target.transaction(async transaction=>{
   for(const tableName of plan.orderedTables){
    const table=tablePlans.get(tableName);if(!table)fail("The plan is missing a selected table.","MIGRATION_PLAN_TABLE_MISSING",{table:tableName});
    if(!table.destinationExists||table.missingTargetColumns.length||table.targetOnlyRequiredColumns?.length)fail("Destination schema is not compatible. Map/create all required columns before execution.","MIGRATION_DESTINATION_SCHEMA_MISMATCH",{table:tableName,missingSourceColumns:table.missingTargetColumns,unmappedRequiredColumns:table.targetOnlyRequiredColumns||[]});
    const primaryKey=table.sourcePrimaryKey||[];if(!primaryKey.length)fail("A primary key is required for stable batch pagination.","MIGRATION_PRIMARY_KEY_REQUIRED",{table:tableName});
    const existing=await countRows(target,tableName);if(existing>0)fail("Destination table already contains data; no rows were overwritten.","MIGRATION_DESTINATION_NOT_EMPTY",{table:tableName,rowCount:existing});
    const targetColumns=table.columns.map(column=>({name:column.target,nullable:column.nullable,defaultValue:column.defaultValue}));
    const mappings=table.columns.map(column=>({source:column.source,target:column.target,transform:column.transform||"IDENTITY",...(Object.hasOwn(column,"defaultValue")?{defaultValue:column.defaultValue}:{})}));
    let offset=0,read=0,inserted=0;
    while(true){
     const batch=await readBatch(source,tableName,primaryKey,batchSize,offset);if(!batch.length)break;
     const rows=batch.map(row=>mapRow(row,mappings,targetColumns,tableName));
     await target.getQueryInterface().bulkInsert(tableName,rows,{transaction});
     read+=batch.length;inserted+=batch.length;offset+=batch.length;
     onProgress({table:tableName,rowsRead:read,rowsInserted:inserted});
     if(batch.length<batchSize)break;
    }
    report.tables.push({table:tableName,rowsRead:read,rowsInserted:inserted,destinationRowsBefore:existing});
    report.totalRowsRead+=read;report.totalRowsInserted+=inserted;
   }
  });
  report.status="SUCCEEDED";report.completedAt=new Date().toISOString();return report;
 }catch(error){report.status="FAILED";report.completedAt=new Date().toISOString();report.errorCode=error.code||"MIGRATION_EXECUTION_FAILED";report.errorMessage=error.message;report.rolledBack=true;report.completedTables=[];throw Object.assign(error,{migrationReport:report});}
}
import {mapMigrationRow as mapRow} from "./migrationValueMapper.js";
export const MIGRATION_BATCH_SIZE=Object.freeze({default:DEFAULT_BATCH_SIZE,max:MAX_BATCH_SIZE});
