import {createHash} from "node:crypto";
import {buildSequelizeTableDefinition,buildSequelizeColumnDefinition} from "./migrationSchemaBuilder.js";
const DEFAULT_BATCH_SIZE=500,MAX_BATCH_SIZE=2000;
function fail(message,code,details){throw Object.assign(new Error(message),{code,details});}
function quote(sequelize,name){if(typeof name!=="string"||!name||name.length>128||name.includes("\0"))fail("Unsafe SQL identifier.","MIGRATION_IDENTIFIER_INVALID");return sequelize.getQueryInterface().queryGenerator.quoteIdentifier(name);}
async function countRows(sequelize,table,transaction){const [rows]=await sequelize.query("SELECT COUNT(*) AS row_count FROM "+quote(sequelize,table),{transaction});return Number(rows?.[0]?.row_count??0);}
async function readBatch(source,table,primaryKey,limit,offset,transaction){const order=" ORDER BY "+primaryKey.map(name=>quote(source,name)).join(", "),sql="SELECT * FROM "+quote(source,table)+order+" LIMIT :limit OFFSET :offset";const [rows]=await source.query(sql,{replacements:{limit,offset},transaction});return rows;}
function throwIfAborted(signal,report,table){if(signal?.aborted){throw Object.assign(new Error("Migration was cancelled. Destination changes were rolled back."),{code:"MIGRATION_CANCELLED",details:{table:table||null,completedTables:[...report.completedTables],totalRowsRead:report.totalRowsRead,totalRowsInserted:report.totalRowsInserted,batchesCompleted:report.batchesCompleted}});}}
export async function executeMigrationPlan({source,target,plan,batchSize=DEFAULT_BATCH_SIZE,onProgress=()=>{},signal}={}){
 if(!source||!target||!plan)fail("Source, destination and migration plan are required.","MIGRATION_EXECUTION_INPUT_REQUIRED");
 if(source===target||plan.source?.id===plan.target?.id)fail("Source and destination must differ.","MIGRATION_SAME_DATABASE");
 if(plan.conflictPolicy!=="FAIL_IF_EXISTS")fail("Only FAIL_IF_EXISTS is supported by this executor.","MIGRATION_CONFLICT_POLICY_UNSUPPORTED");
 if(!Number.isSafeInteger(batchSize)||batchSize<1||batchSize>MAX_BATCH_SIZE)fail("Batch size must be between 1 and 2000.","MIGRATION_BATCH_SIZE_INVALID");
 const tablePlans=new Map(plan.tables.map(table=>[table.name,table]));
 const report={planId:plan.planId,planHash:plan.planHash,status:"RUNNING",startedAt:new Date().toISOString(),completedAt:null,tables:[],completedTables:[],sourceConsistency:"REPEATABLE_READ_SNAPSHOT",batchesCompleted:0,totalRowsRead:0,totalRowsInserted:0};
 try{
  await target.transaction(async transaction=>{
   await source.transaction({isolationLevel:"REPEATABLE READ",readOnly:true},async sourceTransaction=>{
   for(const tableName of plan.orderedTables){
    throwIfAborted(signal,report,tableName);
    const table=tablePlans.get(tableName);if(!table)fail("The plan is missing a selected table.","MIGRATION_PLAN_TABLE_MISSING",{table:tableName});
    if(table.targetOnlyRequiredColumns?.length)fail("Destination table has unmapped required columns.","MIGRATION_DESTINATION_SCHEMA_MISMATCH",{table:tableName,unmappedRequiredColumns:table.targetOnlyRequiredColumns});
    const primaryKey=table.sourcePrimaryKey||[];if(!primaryKey.length)fail("A primary key is required for stable batch pagination.","MIGRATION_PRIMARY_KEY_REQUIRED",{table:tableName});
    if(!table.destinationExists){
     const definition=buildSequelizeTableDefinition({table});
     await target.getQueryInterface().createTable(tableName,definition,{transaction});
     
    }
    const existing=await countRows(target,tableName,transaction);if(existing>0)fail("Destination table already contains data; no rows were overwritten.","MIGRATION_DESTINATION_NOT_EMPTY",{table:tableName,rowCount:existing});
    const addedColumns=[];
    if(table.destinationExists&&table.missingTargetColumns.length){
     for(const targetColumnName of table.missingTargetColumns){
      const column=table.columns.find(item=>item.target===targetColumnName);
      if(!column)fail("A missing destination column has no source mapping.","MIGRATION_DESTINATION_SCHEMA_MISMATCH",{table:tableName,column:targetColumnName});
      if((table.sourcePrimaryKey||[]).includes(column.source))fail("A missing primary-key column cannot be added to an existing table automatically.","MIGRATION_PRIMARY_KEY_MAPPING_MISSING",{table:tableName,column:column.source});
      const definition=buildSequelizeColumnDefinition({column});
      await target.getQueryInterface().addColumn(tableName,targetColumnName,definition,{transaction});
      addedColumns.push(targetColumnName);
     }
    }
    const targetColumns=table.columns.map(column=>({name:column.target,nullable:table.destinationExists?column.nullable:column.sourceNullable,defaultValue:table.destinationExists?column.defaultValue:column.sourceDefaultValue}));
    const mappings=table.columns.map(column=>({source:column.source,target:column.target,transform:column.transform||"IDENTITY",...(Object.hasOwn(column,"defaultValue")?{defaultValue:column.defaultValue}:{})}));
    let offset=0,read=0,inserted=0;
    const tableReport={table:tableName,schemaCreated:!table.destinationExists,columnsAdded:addedColumns,rowsRead:0,rowsInserted:0,destinationRowsBefore:existing,completed:false};
    report.tables.push(tableReport);
    while(true){
     throwIfAborted(signal,report,tableName);
     const batch=await readBatch(source,tableName,primaryKey,batchSize,offset,sourceTransaction);throwIfAborted(signal,report,tableName);if(!batch.length)break;
     const rows=batch.map(row=>mapRow({row,mappings,targetColumns}));
     await target.getQueryInterface().bulkInsert(tableName,rows,{transaction});
     read+=batch.length;inserted+=batch.length;offset+=batch.length;report.batchesCompleted+=1;report.totalRowsRead+=batch.length;report.totalRowsInserted+=batch.length;Object.assign(tableReport,{rowsRead:read,rowsInserted:inserted});
     onProgress({type:"progress",table:tableName,rowsRead:read,rowsInserted:inserted,batchesCompleted:report.batchesCompleted});
     if(batch.length<batchSize)break;
    }
    const destinationRowsAfter=await countRows(target,tableName,transaction);
    Object.assign(tableReport,{destinationRowsAfter,verified:destinationRowsAfter===inserted});
    if(destinationRowsAfter!==inserted)fail("Destination row count does not match the rows copied; the migration transaction was rolled back.","MIGRATION_ROW_COUNT_MISMATCH",{table:tableName,expectedRows:inserted,actualRows:destinationRowsAfter});
    if(!table.destinationExists){
     for(const index of table.recreatableIndexes||[]){
      const mappedFields=index.columns.map(sourceColumn=>table.columns.find(column=>column.source===sourceColumn)?.target);
      if(mappedFields.some(field=>!field))continue;
      const digest=createHash("sha1").update(`${tableName}:${index.name||mappedFields.join(",")}`).digest("hex").slice(0,8);
      const indexPrefix=(`idx_${tableName}_${index.name||"source"}`).replace(/[^a-zA-Z0-9_]/g,"_").slice(0,54);
      const indexName=`${indexPrefix}_${digest}`;
      await target.getQueryInterface().addIndex(tableName,mappedFields,{name:indexName,unique:index.unique===true,transaction});
      tableReport.indexesCreated=(tableReport.indexesCreated||[]).concat({name:indexName,columns:mappedFields,unique:index.unique===true});
     }
    }
    const identityColumns=table.columns.filter(column=>column.sourceIsIdentity===true||column.sourceIsIdentity==="YES"||/^nextval\(/i.test(String(column.sourceDefaultValue||""))).map(column=>column.target);
    for(const columnName of identityColumns){
     const quotedTable=quote(target,tableName),quotedColumn=quote(target,columnName);
     await target.query("SELECT setval(pg_get_serial_sequence(:tableName, :columnName), COALESCE(MAX("+quotedColumn+"), 1), MAX("+quotedColumn+") IS NOT NULL) FROM "+quotedTable,{replacements:{tableName:"public."+tableName,columnName},transaction});
    }
    Object.assign(tableReport,{completed:true});report.completedTables.push(tableName);
    onProgress({type:"table_completed",table:tableName,rowsRead:read,rowsInserted:inserted,destinationRowsAfter,verified:true,completedTables:report.completedTables.length,totalTables:plan.orderedTables.length});
   }
   throwIfAborted(signal,report,null);
   });
  });
  report.status="SUCCEEDED";report.completedAt=new Date().toISOString();return report;
 }catch(error){report.status=error.code==="MIGRATION_CANCELLED"?"CANCELLED":"FAILED";report.completedAt=new Date().toISOString();report.errorCode=error.code||"MIGRATION_EXECUTION_FAILED";report.errorMessage=error.message;report.rolledBack=true;report.recovery={transactionRolledBack:true,retryRequiresFreshPreview:true};throw Object.assign(error,{migrationReport:report});}
}
import {mapMigrationRow as mapRow} from "./migrationValueMapper.js";
export const MIGRATION_BATCH_SIZE=Object.freeze({default:DEFAULT_BATCH_SIZE,max:MAX_BATCH_SIZE});
