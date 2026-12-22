import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import {createPublicKey,diffieHellman,generateKeyPairSync,hkdfSync} from "node:crypto";
import {createTransportEncryption} from "../../src/modules/transport-encryption/index.js";
import {decryptJson,encryptJson} from "../../src/modules/transport-encryption/infrastructure/cryptoPrimitives.js";

const CONTEXT=Buffer.from("universal-ai-assistant:transport:v1");

function createRedisMock(){
 const values=new Map(),indexes=new Map();
 return {
  values,
  async eval(_script,keyCount,indexKey,sessionKey,now,max,ttl,id,stored){
   assert.equal(keyCount,2);
   const index=indexes.get(indexKey)||new Map();
   for(const [member,expiry] of index)if(expiry<=Number(now))index.delete(member);
   if(index.size>=Number(max)){indexes.set(indexKey,index);return 0;}
   values.set(sessionKey,stored);index.set(id,Number(now)+Number(ttl));indexes.set(indexKey,index);return 1;
  },
  async get(key){return values.get(key)||null;},
  async del(key){return values.delete(key)?1:0;},
  async zrem(key,id){return indexes.get(key)?.delete(id)?1:0;}
 };
}

function buildApp({enabled,redis}){
 const app=express();
 app.use(express.json());
 const authenticate=(req,res,next)=>{
  const match=/^Bearer user-(\d+)$/.exec(String(req.headers.authorization||""));
  if(!match)return res.status(401).json({success:false,code:"AUTHENTICATION_REQUIRED"});
  req.auth={userId:Number(match[1])};
  return next();
 };
 const encryption=createTransportEncryption({
  enabled,redis,masterKey:Buffer.alloc(32,5),
  encryptionContext:CONTEXT.toString("utf8"),authenticate
 });
 app.post("/crypto/session",(req,res,next)=>{
  if(!req.headers.authorization)return encryption.sessionHandler(req,res,next);
  return authenticate(req,res,()=>encryption.sessionHandler(req,res,next));
 });
 app.use(encryption.middleware);
 app.post("/auth/login",(req,res)=>res.status(200).json({success:true,data:{username:req.body.username}}));
 app.post("/crypto/test",(req,res)=>res.status(200).json({success:true,data:{
  encryptionSuccessful:true,decryptionSuccessful:true,roundTripSuccessful:true,
  receivedMessage:req.body.message,test:req.body.test===true
 }}));
 app.post("/echo",(req,res)=>res.json({success:true,data:req.body}));
 app.get("/echo-query",(req,res)=>res.json({success:true,data:req.query}));
 app.use((error,_req,res,_next)=>res.status(error.statusCode||500).json({success:false,code:error.code||"INTERNAL_ERROR"}));
 return app;
}

async function openClientSession(app,{authorization}={}){
 const client=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const clientPublicKey=client.publicKey.export({format:"der",type:"spki"}).toString("base64url");
 let sessionRequest=request(app).post("/crypto/session");
 if(authorization)sessionRequest=sessionRequest.set("authorization",authorization);
 const sessionResponse=await sessionRequest.send({clientPublicKey}).expect(201);
 const session=sessionResponse.body.data;
 assert.ok(session.sessionId);
 const serverPublicKey=createPublicKey({key:Buffer.from(session.serverPublicKey,"base64url"),format:"der",type:"spki"});
 const sharedSecret=diffieHellman({privateKey:client.privateKey,publicKey:serverPublicKey});
 const sessionKey=Buffer.from(hkdfSync("sha256",sharedSecret,Buffer.from(session.salt,"base64url"),CONTEXT,32));
 sharedSecret.fill(0);
 return {session,sessionKey};
}

function encryptedRequest(app,method,path,session,sessionKey,authorization){
 let req=request(app)[method](path).set("x-crypto-session-id",session.sessionId);
 if(authorization)req=req.set("authorization",authorization);
 return req;
}

test("ECDH session enables encrypted JSON requests and encrypted API responses for its owner",async()=>{
 const redis=createRedisMock(),app=buildApp({enabled:true,redis});
 const {session,sessionKey}=await openClientSession(app,{authorization:"Bearer user-7"});
 assert.equal(session.algorithm,"ECDH-P256/HKDF-SHA256/AES-256-GCM");
 const auth="Bearer user-7",payload={action:"echo",nested:{count:3}};
 const response=await encryptedRequest(app,"post","/echo",session,sessionKey,auth).send(encryptJson(payload,sessionKey)).expect(200);
 assert.deepEqual(decryptJson(response.body,sessionKey),{success:true,data:payload});
 const queryPayload=encryptJson({search:"private query",page:2},sessionKey);
 const queryResponse=await encryptedRequest(app,"get","/echo-query",session,sessionKey,auth).query({reqData:JSON.stringify(queryPayload)}).expect(200);
 assert.deepEqual(decryptJson(queryResponse.body,sessionKey),{success:true,data:{search:"private query",page:2}});
 const testResponse=await encryptedRequest(app,"post","/crypto/test",session,sessionKey,auth).send(encryptJson({message:"Hello Aether",test:true},sessionKey)).expect(200);
 assert.deepEqual(decryptJson(testResponse.body,sessionKey).data,{
  encryptionSuccessful:true,decryptionSuccessful:true,roundTripSuccessful:true,receivedMessage:"Hello Aether",test:true
 });
 const tampered=encryptJson({action:"tampered"},sessionKey),tag=Buffer.from(tampered.tag,"base64url");
 tag[0]^=1;tampered.tag=tag.toString("base64url");
 const errorResponse=await encryptedRequest(app,"post","/echo",session,sessionKey,auth).send(tampered).expect(400);
 assert.deepEqual(decryptJson(errorResponse.body,sessionKey),{success:false,code:"REQUEST_DECRYPTION_FAILED"});
 await redis.del("crypto:session:"+session.sessionId);
 await encryptedRequest(app,"post","/echo",session,sessionKey,auth).send(encryptJson({action:"after-revoke"},sessionKey)).expect(401);
 sessionKey.fill(0);
});

test("anonymous bootstrap sessions can only be used for login",async()=>{
 const app=buildApp({enabled:true,redis:createRedisMock()});
 const {session,sessionKey}=await openClientSession(app);
 const loginPayload=encryptJson({username:"master-admin"},sessionKey);
 const loginResponse=await encryptedRequest(app,"post","/auth/login",session,sessionKey).send(loginPayload).expect(200);
 assert.deepEqual(decryptJson(loginResponse.body,sessionKey),{success:true,data:{username:"master-admin"}});
 const blocked=await encryptedRequest(app,"post","/echo",session,sessionKey).send(encryptJson({private:true},sessionKey)).expect(401);
 assert.deepEqual(decryptJson(blocked.body,sessionKey),{success:false,code:"CRYPTO_SESSION_USER_BINDING_REQUIRED"});
 sessionKey.fill(0);
});

test("user-bound encrypted sessions reject missing and mismatched authenticated identities",async()=>{
 const app=buildApp({enabled:true,redis:createRedisMock()});
 const {session,sessionKey}=await openClientSession(app,{authorization:"Bearer user-7"});
 const payload=encryptJson({private:true},sessionKey);
 const missingAuth=await encryptedRequest(app,"post","/echo",session,sessionKey).send(payload).expect(401);
 assert.deepEqual(decryptJson(missingAuth.body,sessionKey),{success:false,code:"AUTHENTICATION_REQUIRED"});
 const wrongOwner=await encryptedRequest(app,"post","/echo",session,sessionKey,"Bearer user-8").send(payload).expect(403);
 assert.deepEqual(decryptJson(wrongOwner.body,sessionKey),{success:false,code:"CRYPTO_SESSION_USER_MISMATCH"});
 await encryptedRequest(app,"post","/echo",session,sessionKey,"Bearer user-7").send(payload).expect(200);
 sessionKey.fill(0);
});

test("encrypted API middleware rejects missing and invalid crypto sessions",async()=>{
 const app=buildApp({enabled:true,redis:createRedisMock()});
 await request(app).post("/echo").send({value:"plaintext"}).expect(401);
 await request(app).post("/echo").set("x-crypto-session-id","unknown").send({value:"plaintext"}).expect(401);
});

test("disabled encryption preserves ordinary JSON API behavior",async()=>{
 const app=buildApp({enabled:false,redis:null});
 const response=await request(app).post("/echo").send({value:"plain JSON"}).expect(200);
 assert.deepEqual(response.body,{success:true,data:{value:"plain JSON"}});
});
