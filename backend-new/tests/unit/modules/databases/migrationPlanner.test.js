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
