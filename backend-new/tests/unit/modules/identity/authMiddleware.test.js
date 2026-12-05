import test from "node:test";
import assert from "node:assert/strict";
import {createAuthMiddleware} from "../../../../src/modules/identity/api/createAuthMiddleware.js";

function response(){return {statusCode:200,body:null,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}};}
function setup({claims={sub:"5",sid:"sid-1",roleId:2,isMasterAdmin:false},session={userId:5,roleId:2,isMasterAdmin:false,expiresAt:"2027-01-01T00:00:00.000Z"},persisted={id:"sid-1",user_id:5,expires_at:"2027-01-01T00:00:00.000Z"}}={}){
 const middleware=createAuthMiddleware({tokenService:{verify:()=>claims},sessionStore:{get:async()=>session},sessionRepository:{findActive:async()=>persisted}});
 return middleware;
}
test("auth middleware accepts token only when Redis and database sessions are active",async()=>{
 const middleware=setup(),req={headers:{authorization:"Bearer token"}},res=response();let called=false;
 await middleware(req,res,()=>{called=true;});
 assert.equal(called,true);assert.equal(req.auth.userId,5);assert.equal(req.auth.roleId,2);
});
test("auth middleware rejects missing bearer token",async()=>{
 const middleware=setup(),req={headers:{}},res=response();let called=false;
 await middleware(req,res,()=>{called=true;});
 assert.equal(res.statusCode,401);assert.equal(called,false);
});
test("auth middleware rejects revoked database sessions",async()=>{
 const middleware=createAuthMiddleware({tokenService:{verify:()=>({sub:"5",sid:"sid-1"})},sessionStore:{get:async()=>({userId:5,roleId:2,isMasterAdmin:false,expiresAt:"2027-01-01T00:00:00.000Z"})},sessionRepository:{findActive:async()=>null}});
 const req={headers:{authorization:"Bearer token"}},res=response();let called=false;
 await middleware(req,res,()=>{called=true;});
 assert.equal(res.statusCode,401);assert.equal(called,false);
});
test("auth middleware forwards infrastructure errors to error handler",async()=>{
 const middleware=createAuthMiddleware({tokenService:{verify:()=>({sub:"5",sid:"sid-1"})},sessionStore:{get:async()=>{throw Object.assign(new Error("redis down"),{code:"ECONNREFUSED"});}},sessionRepository:{findActive:async()=>null}});
 const req={headers:{authorization:"Bearer token"}},res=response();let forwarded;
 await middleware(req,res,error=>{forwarded=error;});
 assert.equal(forwarded.code,"ECONNREFUSED");
});

test("auth middleware uses verified JWT role claims instead of stale Redis role metadata",async()=>{
 const middleware=setup({
  claims:{sub:"5",sid:"sid-1",roleId:1,isMasterAdmin:true},
  session:{userId:5,roleId:2,isMasterAdmin:false,expiresAt:"2027-01-01T00:00:00.000Z"}
 });
 const req={headers:{authorization:"Bearer token"}},res=response();
 await middleware(req,res,()=>{});
 assert.equal(req.auth.roleId,1);
 assert.equal(req.auth.isMasterAdmin,true);
});

test("auth middleware rejects verified tokens without a valid role claim",async()=>{
 const middleware=setup({claims:{sub:"5",sid:"sid-1"}});
 const req={headers:{authorization:"Bearer token"}},res=response();let called=false;
 await middleware(req,res,()=>{called=true;});
 assert.equal(res.statusCode,401);
 assert.equal(called,false);
});

test("auth middleware rejects Redis sessions with invalid expiry timestamps",async()=>{
 const middleware=setup({session:{userId:5,roleId:2,isMasterAdmin:false,expiresAt:"not-a-date"}});
 const req={headers:{authorization:"Bearer token"}},res=response();let called=false;
 await middleware(req,res,()=>{called=true;});
 assert.equal(res.statusCode,401);assert.equal(called,false);
});

test("auth middleware rejects database sessions with invalid expiry timestamps",async()=>{
 const middleware=setup({persisted:{id:"sid-1",user_id:5,expires_at:"not-a-date"}});
 const req={headers:{authorization:"Bearer token"}},res=response();let called=false;
 await middleware(req,res,()=>{called=true;});
 assert.equal(res.statusCode,401);assert.equal(called,false);
});
