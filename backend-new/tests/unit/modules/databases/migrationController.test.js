import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import {createMigrationRouter} from "../../../../src/modules/databases/api/createMigrationRouter.js";
function mockDb({source=false}={}){const rows=[{id:1,name:"A"},{id:2,name:"B"}],state={inserted:[],transactions:0};const tableRows=[{table_name:"users"}],columns=[{name:"id",dataType:"integer",nullable:false,defaultValue:null},{name:"name",dataType:"text",nullable:true,defaultValue:null}];const db={state,getQueryInterface(){return {queryGenerator:{quoteIdentifier:n=>'"'+n+'"'},async bulkInsert(table,values){state.inserted.push(...values);}};},async query(sql,options={}){if(sql.includes("information_schema.tables"))return sql.includes("AS name")?[[{name:"users"}],{}]:[tableRows,{}];if(sql.includes("information_schema.columns"))return [columns,{}];if(sql.includes("table_constraints"))return [[{name:"id"}],{}];if(sql.includes("COUNT(*)"))return [[{row_count:state.inserted.length}],{}];if(sql.startsWith("SELECT *"))return [[{id:1,name:"A"},{id:2,name:"B"}].slice(options.replacements.offset,options.replacements.offset+options.replacements.limit),{}];throw new Error("Unexpected query: "+sql);},async transaction(options,fn){if(typeof options==="function"){fn=options;options={};}state.transactions++;state.transactionOptions=options;return fn({id:"tx",options});}};return db;}
function createMockApprovalService(){
 const calls={submitted:[],authorized:[],started:[],completed:[]};
 return {calls,service:{
  async submit(input,actor){calls.submitted.push({input,actor});return {requestId:"migration-approval-1",status:"PENDING_APPROVAL",expiresAt:"2030-01-01T00:00:00.000Z"};},
  async authorizeExecution(requestId,plan,actor){calls.authorized.push({requestId,plan,actor});},
  async startExecution(requestId,actor){calls.started.push({requestId,actor});},
  async completeExecution(requestId,outcome,actor){calls.completed.push({requestId,outcome,actor});}
 }};
}
function appFor(actor){const source=mockDb({source:true}),target=mockDb(),runtime={getSequelize(id){if(id==="neon")return source;if(id==="supabase")return target;throw Object.assign(new Error("DB unavailable"),{code:"DATABASE_UNAVAILABLE"});}},approval=createMockApprovalService();const app=express();app.use(express.json());app.use("/api/migrations",createMigrationRouter({authenticate:(req,res,next)=>{req.auth=actor;next();},databaseRuntime:runtime,approvalService:approval.service}));return {app,source,target,approval};}
const payload={sourceId:"neon",targetId:"supabase",selectedTables:["users"]};
test("Master Admin receives a read-only migration preview",async()=>{const {app}=appFor({roleId:1,isMasterAdmin:true});const res=await request(app).post("/api/migrations/preview").send(payload);assert.equal(res.status,200);assert.equal(res.body.data.status,"PREVIEW");});
test("regular users cannot inspect or execute migration plans",async()=>{const {app}=appFor({roleId:2,isMasterAdmin:false});assert.equal((await request(app).post("/api/migrations/preview").send(payload)).status,403);assert.equal((await request(app).post("/api/migrations/execute").send({...payload,planHash:"a".repeat(64)})).status,403);});
test("execution requires approval and a fresh preview hash before copying rows transactionally",async()=>{const {app,source,target,approval}=appFor({roleId:1,isMasterAdmin:true});const preview=await request(app).post("/api/migrations/preview").send(payload);assert.equal(preview.status,200);const executionPayload={...payload,planHash:preview.body.data.planHash,batchSize:1};const pending=await request(app).post("/api/migrations/execute").send(executionPayload);assert.equal(pending.status,202);assert.equal(pending.body.approvalRequired,true);assert.equal(target.state.inserted.length,0);assert.equal(approval.calls.submitted.length,1);const result=await request(app).post("/api/migrations/execute").send({...executionPayload,approvalRequestId:pending.body.data.approvalRequestId});assert.equal(result.status,200);assert.equal(result.body.data.status,"SUCCEEDED");assert.equal(result.body.data.totalRowsInserted,2);assert.deepEqual(result.body.data.progressSummary,{totalTables:1,completedTables:1,totalRowsRead:2,totalRowsInserted:2,tables:[{table:"users",rowsRead:2,rowsInserted:2}]});assert.equal(target.state.transactions,1);assert.equal(source.state.transactions,1);assert.equal(source.state.transactionOptions.isolationLevel,"REPEATABLE READ");assert.equal(source.state.transactionOptions.readOnly,true);assert.equal(target.state.inserted.length,2);assert.equal(approval.calls.authorized.length,1);assert.equal(approval.calls.started.length,1);assert.deepEqual(approval.calls.completed.map(item=>item.outcome),["SUCCEEDED"]);});
test("execution rejects a stale plan hash",async()=>{const {app,target}=appFor({roleId:1,isMasterAdmin:true});const result=await request(app).post("/api/migrations/execute").send({...payload,planHash:"a".repeat(64)});assert.equal(result.status,409);assert.equal(result.body.code,"MIGRATION_PLAN_STALE");assert.equal(target.state.inserted.length,0);});
test("rejects unsupported database ids and same-database migration",async()=>{const {app}=appFor({roleId:1,isMasterAdmin:true});assert.equal((await request(app).post("/api/migrations/preview").send({...payload,sourceId:"unknown"})).status,400);assert.equal((await request(app).post("/api/migrations/preview").send({...payload,targetId:"neon"})).status,400);});
test("streams live migration progress events when requested",async()=>{
 const {app,approval}=appFor({roleId:1,isMasterAdmin:true});
 const preview=await request(app).post("/api/migrations/preview").send(payload);
 const executionPayload={...payload,planHash:preview.body.data.planHash,batchSize:1};
 const pending=await request(app).post("/api/migrations/execute").send(executionPayload);
 assert.equal(pending.status,202);
 const result=await request(app).post("/api/migrations/execute").set("Accept","text/event-stream").send({...executionPayload,approvalRequestId:pending.body.data.approvalRequestId});
 assert.equal(result.status,200);
 assert.match(result.headers["content-type"],/text\/event-stream/);
 assert.match(result.text,/event: started\ndata:/);
 assert.match(result.text,/event: progress\ndata:/);
 assert.match(result.text,/event: table_completed\ndata:/);
 assert.match(result.text,/"completedTables":1/);
 assert.match(result.text,/event: completed\ndata:/);
});


test("SQLite backup is accepted as a read-only preview source",async()=>{
 const source=mockDb(),target=mockDb();
 const sqliteAdapter={query(sql){
  if(sql.includes("FROM sqlite_master WHERE type='table'"))return [{name:"users",sql:"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)"}];
  if(sql.startsWith("PRAGMA table_xinfo"))return [{name:"id",type:"INTEGER",notnull:0,pk:1,hidden:0,dflt_value:null},{name:"name",type:"TEXT",notnull:0,pk:0,hidden:0,dflt_value:null}];
  if(sql.startsWith("PRAGMA index_list"))return [];
  if(sql.startsWith("PRAGMA foreign_key_list"))return [];
  if(sql.includes("COUNT(*)"))return {count:2};
  throw new Error("Unexpected SQLite inspection query: "+sql);
 }};
 const runtime={getSequelize(id){if(id==="supabase")return target;throw Object.assign(new Error("Unexpected database"),{code:"DATABASE_UNAVAILABLE"});},getAdapter(id){assert.equal(id,"sqlite");return sqliteAdapter;}};
 const app=express();app.use(express.json());app.use("/api/migrations",createMigrationRouter({authenticate:(req,res,next)=>{req.auth={roleId:1,isMasterAdmin:true};next();},databaseRuntime:runtime}));
 const response=await request(app).post("/api/migrations/preview").send({sourceId:"sqlite",targetId:"supabase",selectedTables:["users"]});
 assert.equal(response.status,200);
 assert.equal(response.body.data.source.id,"sqlite");
 assert.equal(response.body.data.source.type,"sqlite");
 assert.equal(response.body.data.target.id,"supabase");
 assert.equal(response.body.data.tables[0].name,"users");
 assert.equal(response.body.data.tables[0].sourcePrimaryKey[0],"id");
});
test("SQLite backup cannot be selected as a migration destination",async()=>{
 const {app}=appFor({roleId:1,isMasterAdmin:true});
 const response=await request(app).post("/api/migrations/preview").send({sourceId:"neon",targetId:"sqlite",selectedTables:["users"]});
 assert.equal(response.status,400);
 assert.equal(response.body.code,"MIGRATION_DATABASE_INVALID");
});

test("destination table endpoint returns schema and name records for the UI",async()=>{
 const {app}=appFor({roleId:1,isMasterAdmin:true});
 const response=await request(app).get("/api/migrations/supabase/tables");
 assert.equal(response.status,200);
 assert.deepEqual(response.body.data.tables,[{schema:"public",name:"users"}]);
});
test("destination table endpoint rejects regular users",async()=>{
 const {app}=appFor({roleId:2,isMasterAdmin:false});
 const response=await request(app).get("/api/migrations/supabase/tables");
 assert.equal(response.status,403);
});
