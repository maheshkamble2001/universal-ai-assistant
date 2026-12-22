import test from "node:test";
import assert from "node:assert/strict";
import {createAuthService} from "../../../../src/modules/identity/application/authService.js";

function setup(overrides={}){
 const calls={created:[],revoked:[],saved:[],removed:[]};
 const dependencies={
  userRepository:{findByEmail:async(_email,options)=>({id:7,full_name:"Test User",email:"test@example.com",password_hash:"hash",role_id:2,is_master_admin:0,is_active:1,...overrides.user})},
  sessionRepository:{create:async(value)=>calls.created.push(value),revoke:async(id,at)=>calls.revoked.push({id,at})},
  sessionStore:{save:async(id,value,ttl)=>calls.saved.push({id,value,ttl}),remove:async(id)=>calls.removed.push(id)},
  passwordVerifier:async()=>true,
  tokenService:{sign:(claims,options)=>JSON.stringify({claims,options})},
  clock:()=>new Date("2026-12-04T10:00:00.000Z"),
  ...overrides.dependencies
 };
 return {service:createAuthService(dependencies),calls};
}

test("login creates persistent and Redis session and returns a safe user",async()=>{
 const {service,calls}=setup();
 const result=await service.login({email:" TEST@EXAMPLE.COM ",password:"secret"});
 assert.equal(calls.created.length,1);
 assert.equal(calls.created[0].user_id,7);
 assert.equal(calls.saved.length,1);
 assert.equal(result.user.roleId,2);
 assert.equal("password_hash" in result.user,false);
 assert.equal(result.tokenType,"Bearer");
});

test("login rejects invalid credentials without creating a session",async()=>{
 const {service,calls}=setup({dependencies:{passwordVerifier:async()=>false}});
 await assert.rejects(service.login({email:"test@example.com",password:"wrong"}),{code:"INVALID_CREDENTIALS",statusCode:401});
 assert.equal(calls.created.length,0);
 assert.equal(calls.saved.length,0);
});

test("login rejects inactive accounts",async()=>{
 const {service,calls}=setup({user:{is_active:0}});
 await assert.rejects(service.login({email:"test@example.com",password:"secret"}),{code:"INVALID_CREDENTIALS"});
 assert.equal(calls.created.length,0);
});

test("Redis failure revokes the database session",async()=>{
 const {service,calls}=setup({dependencies:{sessionStore:{save:async()=>{throw Object.assign(new Error("offline"),{code:"ECONNREFUSED"});},remove:async()=>{}}}});
 await assert.rejects(service.login({email:"test@example.com",password:"secret"}),{code:"SESSION_STORE_UNAVAILABLE",statusCode:503});
 assert.equal(calls.created.length,1);
 assert.equal(calls.revoked.length,1);
});

test("logout revokes database and Redis session",async()=>{
 const {service,calls}=setup();
 assert.equal(await service.logout("session-1"),true);
 assert.equal(calls.revoked[0].id,"session-1");
 assert.equal(calls.removed[0],"session-1");
});

test("login attempt protection locks an account after the existing 10-attempt window",async()=>{
 let attempts=0,locked=false,cleared=false;
 const loginAttemptStore={
  getStatus:async()=>({locked}),
  recordFailure:async()=>{attempts+=1;locked=attempts>=10;return {locked};},
  clear:async()=>{cleared=true;attempts=0;locked=false;}
 };
 const {service}=setup({dependencies:{loginAttemptStore,passwordVerifier:async()=>false}});
 for(let i=0;i<9;i++){
  await assert.rejects(service.login({email:"test@example.com",password:"wrong"}),{code:"INVALID_CREDENTIALS",statusCode:401});
 }
 await assert.rejects(service.login({email:"test@example.com",password:"wrong"}),{code:"LOGIN_ACCOUNT_LOCKED",statusCode:429});
 await assert.rejects(service.login({email:"test@example.com",password:"wrong"}),{code:"LOGIN_ACCOUNT_LOCKED",statusCode:429});
 assert.equal(attempts,10);
 assert.equal(cleared,false);
});
