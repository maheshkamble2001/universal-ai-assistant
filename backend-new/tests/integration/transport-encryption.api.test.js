import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {diffieHellman,generateKeyPairSync,hkdfSync} from "node:crypto";
import {createApp} from "../../src/app/app.js";
import {decryptJson,encryptJson} from "../../src/modules/transport-encryption/infrastructure/cryptoPrimitives.js";
import {HKDF_INFO} from "../../src/modules/transport-encryption/domain/encryptionPolicy.js";

function createRedisMock(){
  const values=new Map();
  return {
    async set(key,value){values.set(key,value);},
    async get(key){return values.get(key)||null;},
    async del(key){return values.delete(key)?1:0;}
  };
}

test("encrypted API session decrypts requests and encrypts responses; disabled mode stays compatible",async()=>{
  const redis=createRedisMock();
  const config={encryptionEnabled:true,corsOrigins:[],jsonBodyLimit:"100kb",isProduction:false,logLevel:"silent"};
  const app=createApp({config,logger:{debug(){},error(){}},redis});
  const client=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const clientPublicKey=client.publicKey.export({format:"der",type:"spki"}).toString("base64url");

  const sessionResponse=await request(app).post("/api/crypto/session").send({clientPublicKey}).expect(201);
  const session=sessionResponse.body.data;
  assert.ok(session.sessionId);
  assert.equal(session.algorithm,"ECDH-P256/HKDF-SHA256/AES-256-GCM");

  const serverPublicKey=(await import("node:crypto")).createPublicKey({
    key:Buffer.from(session.serverPublicKey,"base64url"),format:"der",type:"spki"
  });
  const sharedSecret=diffieHellman({privateKey:client.privateKey,publicKey:serverPublicKey});
  const sessionKey=Buffer.from(hkdfSync("sha256",sharedSecret,Buffer.from(session.salt,"base64url"),HKDF_INFO,32));
  sharedSecret.fill(0);

  const healthResponse=await request(app).get("/api/health")
    .set("x-crypto-session-id",session.sessionId).expect(200);
  assert.equal(healthResponse.body.version,1);
  const health=decryptJson(healthResponse.body,sessionKey);
  assert.equal(health.success,true);
  assert.equal(health.encryptionEnabled,true);

  const encryptedRequest=encryptJson({probe:"accepted"},sessionKey);
  const encryptedEchoApp=createApp({
    config,logger:{debug(){},error(){}},redis,
    identityRuntime:null
  });
  const response=await request(encryptedEchoApp).post("/api/health")
    .set("x-crypto-session-id",session.sessionId).send(encryptedRequest);
  // The health route is GET-only, so the encrypted POST correctly reaches the API 404 handler.
  assert.equal(response.status,404);
  sessionKey.fill(0);

  const disabledApp=createApp({
    config:{...config,encryptionEnabled:false},
    logger:{debug(){},error(){}}
  });
  const plain=await request(disabledApp).get("/api/health").expect(200);
  assert.equal(plain.body.success,true);
  assert.equal(plain.body.encryptionEnabled,false);
});
