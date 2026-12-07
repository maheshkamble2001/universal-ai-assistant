import test from "node:test";import assert from "node:assert/strict";import {executeMigrationPlan} from "../../../../src/modules/databases/migrations/migrationExecutor.js";
function setup({existingRows=0,failOnInsert=false,failSourceCommit=false}={}){const state={inserted:[],createdTables:[],createdIndexes:[],addedColumns:[],transactions:0,sourceTransactions:0,sourceTransactionOptions:null,sourceReadsWithSnapshot:0,sourceRolledBack:false,rolledBack:false};const source={getQueryInterface(){return {queryGenerator:{quoteIdentifier:name=>'"'+name.replaceAll('"','""')+'"' } };},async transaction(options,fn){state.sourceTransactions++;state.sourceTransactionOptions=options;try{const result=await fn({id:"source-tx"});if(failSourceCommit)throw Object.assign(new Error("source snapshot commit failed"),{code:"SOURCE_COMMIT_FAILED"});return result;}catch(error){state.sourceRolledBack=true;throw error;}},async query(sql,{replacements,transaction}){if(transaction?.id==="source-tx")state.sourceReadsWithSnapshot++;const rows=[{id:1,name:"A"},{id:2,name:"B"}].slice(replacements.offset,replacements.offset+replacements.limit);return [rows,{}];}};const target={getQueryInterface(){return {queryGenerator:{quoteIdentifier:name=>'"'+name+'"'},async bulkInsert(table,rows){if(failOnInsert&&table==="users")throw Object.assign(new Error("write failed"),{code:"WRITE_FAILED"});state.inserted.push({table,rows});},async createTable(table,definition){state.createdTables.push({table,definition});},async addIndex(table,fields,options){state.createdIndexes.push({table,fields,options});},async addColumn(table,name,definition){state.addedColumns.push({table,name,definition});}};},async query(){return [[{row_count:existingRows+state.inserted.filter(item=>item.table==="users").reduce((sum,item)=>sum+item.rows.length,0)}],{}];},async transaction(fn){state.transactions++;const previous=state.inserted.length;try{return await fn({id:"tx"});}catch(error){state.rolledBack=true;state.inserted.length=previous;throw error;}}};return {source,target,state};}
const plan={source:{id:"neon"},target:{id:"supabase"},planId:"plan-1",planHash:"a".repeat(64),conflictPolicy:"FAIL_IF_EXISTS",orderedTables:["users"],tables:[{name:"users",destinationExists:true,missingTargetColumns:[],columns:[{source:"id",target:"id",nullable:false},{source:"name",target:"name",nullable:true}],sourcePrimaryKey:["id"]}]};
test("copies rows in batches within one destination transaction",async()=>{const {source,target,state}=setup();const report=await executeMigrationPlan({source,target,plan,batchSize:1});assert.equal(report.status,"SUCCEEDED");assert.equal(report.totalRowsRead,2);assert.equal(state.transactions,1);assert.equal(state.sourceTransactions,1);assert.equal(state.sourceTransactionOptions.isolationLevel,"REPEATABLE READ");assert.equal(state.sourceTransactionOptions.readOnly,true);assert.equal(state.sourceReadsWithSnapshot,3);assert.equal(state.inserted.length,2);});
test("does not write into a populated destination with FAIL_IF_EXISTS",async()=>{const {source,target,state}=setup({existingRows:3});await assert.rejects(executeMigrationPlan({source,target,plan}),{code:"MIGRATION_DESTINATION_NOT_EMPTY"});assert.equal(state.inserted.length,0);});
test("rolls back the destination transaction on write failure",async()=>{const {source,target,state}=setup({failOnInsert:true});await assert.rejects(executeMigrationPlan({source,target,plan}),error=>error.code==="WRITE_FAILED"&&error.migrationReport.rolledBack===true);assert.equal(state.rolledBack,true);assert.equal(state.sourceRolledBack,true);assert.equal(state.inserted.length,0);});
test("rejects unsupported policy and invalid batch size",async()=>{const {source,target}=setup();await assert.rejects(executeMigrationPlan({source,target,plan:{...plan,conflictPolicy:"SKIP_IDENTICAL"}}),{code:"MIGRATION_CONFLICT_POLICY_UNSUPPORTED"});await assert.rejects(executeMigrationPlan({source,target,plan,batchSize:0}),{code:"MIGRATION_BATCH_SIZE_INVALID"});});
test("rejects absent destination columns before data copy",async()=>{const {source,target,state}=setup();await assert.rejects(executeMigrationPlan({source,target,plan:{...plan,tables:[{...plan.tables[0],missingTargetColumns:["email"]}]}}),{code:"MIGRATION_DESTINATION_SCHEMA_MISMATCH"});assert.equal(state.inserted.length,0);});
test("rejects plans that identify the same source and destination database",async()=>{const {source,target}=setup();await assert.rejects(executeMigrationPlan({source,target,plan:{...plan,target:{id:"neon"}}}),{code:"MIGRATION_SAME_DATABASE"});});

test("creates a missing destination table in the same transaction before copying rows",async()=>{
 const {source,target,state}=setup();
 const createPlan={...plan,tables:[{...plan.tables[0],destinationExists:false,missingTargetColumns:["id","name"],columns:[
  {source:"id",target:"id",sourceType:"integer",sourceNullable:false,sourceDefaultValue:null,sourcePrimaryKey:true},
  {source:"name",target:"name",sourceType:"text",sourceNullable:true,sourceDefaultValue:null}
 ]}]};
 const report=await executeMigrationPlan({source,target,plan:createPlan,batchSize:2});
 assert.equal(state.transactions,1);
 assert.equal(state.createdTables.length,1);
 assert.equal(state.createdTables[0].table,"users");
 assert.equal(state.createdTables[0].definition.id.primaryKey,true);
 assert.equal(state.inserted.length,1);
 assert.equal(report.tables[0].schemaCreated,true);
});

test("cancels between batches, rolls back writes and preserves recovery progress",async()=>{
 const {source,target,state}=setup();
 const controller=new AbortController();
 await assert.rejects(executeMigrationPlan({source,target,plan,batchSize:1,signal:controller.signal,onProgress:update=>{if(update.type==="progress")controller.abort();}}),error=>{
  assert.equal(error.code,"MIGRATION_CANCELLED");
  assert.equal(error.migrationReport.status,"CANCELLED");
  assert.equal(error.migrationReport.rolledBack,true);
  assert.equal(error.migrationReport.recovery.transactionRolledBack,true);
  assert.equal(error.migrationReport.batchesCompleted,1);
  assert.equal(error.migrationReport.totalRowsInserted,1);
  assert.deepEqual(error.migrationReport.completedTables,[]);
  return true;
 });
 assert.equal(state.rolledBack,true);
 assert.equal(state.inserted.length,0);
});

test("rolls back when destination row count differs from copied rows",async()=>{
 const {source,target,state}=setup();
 const query=target.query.bind(target);
 target.query=async(...args)=>{const result=await query(...args);if(state.inserted.length>0)return [[{row_count:1}],{}];return result;};
 await assert.rejects(executeMigrationPlan({source,target,plan,batchSize:2}),error=>{
  assert.equal(error.code,"MIGRATION_ROW_COUNT_MISMATCH");
  assert.equal(error.details.expectedRows,2);
  assert.equal(error.details.actualRows,1);
  assert.equal(error.migrationReport.rolledBack,true);
  return true;
 });
 assert.equal(state.rolledBack,true);
 assert.equal(state.inserted.length,0);
});

test("rolls back destination writes if the read snapshot cannot commit",async()=>{
 const {source,target,state}=setup({failSourceCommit:true});
 await assert.rejects(executeMigrationPlan({source,target,plan,batchSize:2}),error=>error.code==="SOURCE_COMMIT_FAILED"&&error.migrationReport.rolledBack===true);
 assert.equal(state.sourceTransactions,1);
 assert.equal(state.sourceRolledBack,true);assert.equal(state.rolledBack,true);
 assert.equal(state.inserted.length,0);
});

test("recreates supported source indexes only when creating a new destination table",async()=>{
 const {source,target,state}=setup();
 const createPlan={...plan,tables:[{...plan.tables[0],destinationExists:false,missingTargetColumns:["id","name"],recreatableIndexes:[{name:"users_name_idx",unique:true,columns:["name"]}],columns:[
  {source:"id",target:"id",sourceType:"integer",sourceNullable:false,sourceDefaultValue:null,sourcePrimaryKey:true},
  {source:"name",target:"name",sourceType:"text",sourceNullable:true,sourceDefaultValue:null}
 ]}]};
 const report=await executeMigrationPlan({source,target,plan:createPlan,batchSize:2});
 assert.equal(state.createdIndexes.length,1);
 assert.equal(state.createdIndexes[0].table,"users");
 assert.deepEqual(state.createdIndexes[0].fields,["name"]);
 assert.equal(state.createdIndexes[0].options.unique,true);
 assert.equal(report.tables[0].indexesCreated.length,1);
 const existingPlan={...plan,tables:[{...plan.tables[0],recreatableIndexes:[{name:"users_name_idx",unique:true,columns:["name"]}]}]};
 const existing=setup();
 await executeMigrationPlan({source:existing.source,target:existing.target,plan:existingPlan,batchSize:2});
 assert.equal(existing.state.createdIndexes.length,0);
});

test("adds supported missing columns only to an empty existing destination table",async()=>{
 const {source,target,state}=setup();
 const existingPlan={...plan,tables:[{...plan.tables[0],destinationExists:true,missingTargetColumns:["email"],columns:[
  {source:"id",target:"id",sourceType:"integer",sourceNullable:false,nullable:false},
  {source:"name",target:"name",sourceType:"text",sourceNullable:true,nullable:true},
  {source:"email",target:"email",sourceType:"text",sourceNullable:true,nullable:true}
 ]}]};
 const report=await executeMigrationPlan({source,target,plan:existingPlan,batchSize:2});
 assert.equal(state.addedColumns.length,1);
 assert.equal(state.addedColumns[0].table,"users");
 assert.equal(state.addedColumns[0].name,"email");
 assert.equal(report.tables[0].columnsAdded[0],"email");
});
test("does not add missing columns when the destination table contains data",async()=>{
 const {source,target,state}=setup({existingRows:2});
 const existingPlan={...plan,tables:[{...plan.tables[0],destinationExists:true,missingTargetColumns:["email"],columns:[
  {source:"id",target:"id",sourceType:"integer",sourceNullable:false},
  {source:"name",target:"name",sourceType:"text",sourceNullable:true},
  {source:"email",target:"email",sourceType:"text",sourceNullable:true}
 ]}]};
 await assert.rejects(executeMigrationPlan({source,target,plan:existingPlan}),{code:"MIGRATION_DESTINATION_NOT_EMPTY"});
 assert.equal(state.addedColumns.length,0);
});

test("rejects unmapped required destination columns before changing destination schema",async()=>{
 const {source,target,state}=setup();
 const blockedPlan={...plan,tables:[{...plan.tables[0],targetOnlyRequiredColumns:["tenant_id"],missingTargetColumns:["email"],columns:[
  {source:"id",target:"id",sourceType:"integer",sourceNullable:false},
  {source:"name",target:"name",sourceType:"text",sourceNullable:true},
  {source:"email",target:"email",sourceType:"text",sourceNullable:true}
 ]}]};
 await assert.rejects(executeMigrationPlan({source,target,plan:blockedPlan}),error=>error.code==="MIGRATION_DESTINATION_SCHEMA_MISMATCH"&&error.details.unmappedRequiredColumns[0]==="tenant_id");
 assert.equal(state.addedColumns.length,0);
 assert.equal(state.inserted.length,0);
});
