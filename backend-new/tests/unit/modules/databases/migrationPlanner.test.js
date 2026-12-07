import test from "node:test";import assert from "node:assert/strict";import {createMigrationPlan} from "../../../../src/modules/databases/migrations/migrationPlanner.js";
const source={id:"neon",type:"postgres"},target={id:"supabase",type:"postgres"},sourceTables=[{name:"users",columns:[{name:"id",dataType:"integer"}]},{name:"sessions",columns:[{name:"id"},{name:"user_id"}]}];
test("builds a deterministic preview with selected table order and column mapping",()=>{const args={source,target,sourceTables,targetTables:[{name:"users",columns:[{name:"id",dataType:"integer"}]}],selectedTables:["users","sessions"],columnMappings:{sessions:{user_id:"account_id"}}};const a=createMigrationPlan(args),b=createMigrationPlan(args);assert.deepEqual(a.orderedTables,["users","sessions"]);assert.equal(a.tables[1].columns[1].target,"account_id");assert.equal(a.planHash,b.planHash);assert.equal(a.status,"PREVIEW");});
test("allows independent selection and reports optional related-table warning",()=>{const plan=createMigrationPlan({source,target,sourceTables,selectedTables:["sessions"],relationships:[{sourceTable:"sessions",targetTable:"users",sourceColumn:"user_id",targetColumn:"id"}]});assert.equal(plan.relationshipWarnings.length,1);});
test("rejects missing required dependency and dependency cycles",()=>{assert.throws(()=>createMigrationPlan({source,target,sourceTables,selectedTables:["sessions"],dependencies:[{table:"sessions",dependsOn:"users",required:true}]}),{code:"MIGRATION_REQUIRED_DEPENDENCY_MISSING"});assert.throws(()=>createMigrationPlan({source,target,sourceTables,selectedTables:["users","sessions"],dependencies:[{table:"users",dependsOn:"sessions"},{table:"sessions",dependsOn:"users"}]}),{code:"MIGRATION_DEPENDENCY_CYCLE"});});
test("rejects same source and destination and read-only destination",()=>{assert.throws(()=>createMigrationPlan({source,target:{...source},sourceTables,selectedTables:["users"]}),{code:"MIGRATION_SAME_DATABASE"});assert.throws(()=>createMigrationPlan({source,target:{...target,role:"backup"},sourceTables,selectedTables:["users"]}),{code:"MIGRATION_TARGET_READ_ONLY"});});
test("rejects unknown tables and unsupported conflict policy",()=>{assert.throws(()=>createMigrationPlan({source,target,sourceTables,selectedTables:["unknown"]}),{code:"MIGRATION_SOURCE_TABLE_NOT_FOUND"});assert.throws(()=>createMigrationPlan({source,target,sourceTables,selectedTables:["users"],conflictPolicy:"OVERWRITE"}),{code:"MIGRATION_CONFLICT_POLICY_INVALID"});});
test("includes source column metadata needed for safe destination schema creation",()=>{
 const metadata={name:"id",dataType:"integer",nullable:false,defaultValue:"nextval('users_id_seq'::regclass)",isIdentity:"YES",characterLength:null,numericPrecision:32,numericScale:0};
 const plan=createMigrationPlan({source,target,sourceTables:[{name:"users",columns:[metadata],primaryKey:["id"]}],selectedTables:["users"]});
 const column=plan.tables[0].columns[0];
 assert.equal(column.sourceNullable,false);
 assert.equal(column.sourceDefaultValue,metadata.defaultValue);
 assert.equal(column.sourceIsIdentity,true);
 assert.equal(column.sourceNumericPrecision,32);
 assert.equal(column.sourceNumericScale,0);
});

test("preview exposes table actions, key metadata, schema warnings and a summary",()=>{
 const plan=createMigrationPlan({source,target,sourceTables:[
  {name:"users",primaryKey:["id"],columns:[{name:"id",dataType:"integer",nullable:false,isIdentity:"YES"},{name:"profile",dataType:"USER-DEFINED"}]},
  {name:"sessions",primaryKey:["id"],columns:[{name:"id",dataType:"integer"}]}
 ],targetTables:[{name:"sessions",columns:[{name:"id",dataType:"integer"}]}],selectedTables:["users","sessions"]});
 const users=plan.tables.find(table=>table.name==="users");
 const sessions=plan.tables.find(table=>table.name==="sessions");
 assert.equal(users.action,"CREATE_TABLE");
 assert.equal(users.columns[0].isPrimaryKey,true);
 assert.equal(users.columns[0].isIdentity,true);
 assert.equal(users.schemaWarnings[0].code,"MIGRATION_COLUMN_TYPE_UNSUPPORTED");
 assert.equal(sessions.action,"EXISTS");
 assert.deepEqual(plan.summary,{totalTables:2,tablesToCreate:1,existingTables:1,totalColumns:3,columnsToCreate:2,missingDestinationColumns:0,schemaErrors:1,migrationWarnings:0,indexesInspected:0,foreignKeysInspected:0,unsupportedFeatures:0});
});


test("summarizes SQLite indexes, foreign keys and unsupported schema features as warnings",()=>{
 const plan=createMigrationPlan({source:{id:"sqlite",type:"sqlite",role:"backup"},target,sourceTables:[{
  name:"accounts",primaryKey:["id"],columns:[{name:"id",dataType:"bigint",nullable:false}],
  indexes:[
   {name:"idx_accounts_email",unique:true,columns:["email"],where:"email IS NOT NULL"},
   {name:"idx_accounts_lower_email",unique:false,columns:[],where:null}
  ],
  foreignKeys:[{id:0,sequence:0,from:"role_id",table:"roles",to:"id",onUpdate:"CASCADE",onDelete:"RESTRICT"}],
  unsupportedFeatures:["GENERATED_OR_HIDDEN_COLUMNS"]
 }],selectedTables:["accounts"]});
 const table=plan.tables[0];
 assert.equal(table.sourceIndexes.length,2);
 assert.equal(table.indexWarnings.length,2);
 assert.equal(table.foreignKeyWarnings[0].onDelete,"RESTRICT");
 assert.equal(table.unsupportedFeatureWarnings[0].feature,"GENERATED_OR_HIDDEN_COLUMNS");
 assert.equal(table.migrationWarnings.length,4);
 assert.deepEqual(plan.summary,{totalTables:1,tablesToCreate:1,existingTables:0,totalColumns:1,columnsToCreate:1,missingDestinationColumns:0,schemaErrors:0,migrationWarnings:4,indexesInspected:2,foreignKeysInspected:1,unsupportedFeatures:1});
 assert.equal(plan.requiresDestinationSchemaChanges,true);
});

test("detects unmapped required destination columns and validates missing source column types",()=>{
 const plan=createMigrationPlan({source,target,sourceTables:[{name:"users",primaryKey:["id"],columns:[
  {name:"id",dataType:"integer",nullable:false},
  {name:"metadata",dataType:"USER-DEFINED",nullable:true}
 ]}],targetTables:[{name:"users",columns:[
  {name:"id",dataType:"integer",nullable:false},
  {name:"tenant_id",dataType:"uuid",nullable:false,defaultValue:null}
 ]}],selectedTables:["users"]});
 const table=plan.tables[0];
 assert.deepEqual(table.targetOnlyRequiredColumns,["tenant_id"]);
 assert.equal(table.schemaWarnings[0].code,"MIGRATION_COLUMN_TYPE_UNSUPPORTED");
 assert.equal(table.schemaWarnings[0].column,"metadata");
});
