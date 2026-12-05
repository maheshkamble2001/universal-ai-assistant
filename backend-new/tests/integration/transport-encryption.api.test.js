import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import {createPublicKey,diffieHellman,generateKeyPairSync,hkdfSync} from "node:crypto";
import {createTransportEncryption} from "../../src/modules/transport-encryption/index.js";
import {decryptJson,encryptJson} from "../../src/modules/transport-encryption/infrastructure/cryptoPrimitives.js";
import {HKDF_INFO} from "../../src/modules/transport-encryption/domain/encryptionPolicy.js";

function createRedisMock(){
  const values=new Map(),indexes=new Map();
  return {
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
  const encryption=createTransportEncryption({enabled,redis});
  app.post("/crypto/session",encryption.sessionHandler);
  app.use(encryption.middleware);
  app.post("/echo",(req,res)=>res.json({success:true,data:req.body}));
  app.get("/echo-query",(req,res)=>res.json({success:true,data:req.query}));
  app.use((error,_req,res,_next)=>res.status(error.statusCode||500).json({success:false,code:error.code||"INTERNAL_ERROR"}));
  return app;
}

test("ECDH session enables encrypted JSON requests and encrypted API responses",async()=>{
  const redis=createRedisMock(),app=buildApp({enabled:true,redis});
  const client=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const clientPublicKey=client.publicKey.export({format:"der",type:"spki"}).toString("base64url");
  const sessionResponse=await request(app).post("/crypto/session").send({clientPublicKey}).expect(201);
  const session=sessionResponse.body.data;
  assert.ok(session.sessionId);
  assert.equal(session.algorithm,"ECDH-P256/HKDF-SHA256/AES-256-GCM");

  const serverPublicKey=createPublicKey({key:Buffer.from(session.serverPublicKey,"base64url"),format:"der",type:"spki"});
  const sharedSecret=diffieHellman({privateKey:client.privateKey,publicKey:serverPublicKey});
  const sessionKey=Buffer.from(hkdfSync("sha256",sharedSecret,Buffer.from(session.salt,"base64url"),HKDF_INFO,32));
  sharedSecret.fill(0);

  const payload={action:"echo",nested:{count:3}};
  const response=await request(app).post("/echo")
    .set("x-crypto-session-id",session.sessionId)
    .send(encryptJson(payload,sessionKey)).expect(200);
  assert.deepEqual(decryptJson(response.body,sessionKey),{success:true,data:payload});

  const queryPayload=encryptJson({search:"private query",page:2},sessionKey);
  const queryResponse=await request(app).get("/echo-query")
    .set("x-crypto-session-id",session.sessionId)
    .query({reqData:JSON.stringify(queryPayload)}).expect(200);
  assert.deepEqual(decryptJson(queryResponse.body,sessionKey),{success:true,data:{search:"private query",page:2}});

  const tampered=encryptJson({action:"tampered"},sessionKey);
  const tag=Buffer.from(tampered.tag,"base64url");tag[0]^=1;tampered.tag=tag.toString("base64url");
  const errorResponse=await request(app).post("/echo")
    .set("x-crypto-session-id",session.sessionId)
    .send(tampered).expect(400);
  assert.deepEqual(decryptJson(errorResponse.body,sessionKey),{success:false,code:"REQUEST_DECRYPTION_FAILED"});

  await redis.del("crypto:session:"+session.sessionId);
  await request(app).post("/echo")
    .set("x-crypto-session-id",session.sessionId)
    .send(encryptJson({action:"after-revoke"},sessionKey)).expect(401);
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
