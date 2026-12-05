import test from "node:test";
import assert from "node:assert/strict";
import {createRedisCryptoSessionStore} from "../../../../src/modules/transport-encryption/infrastructure/redisCryptoSessionStore.js";
import {CRYPTO_SESSION_TTL_MS} from "../../../../src/modules/transport-encryption/domain/encryptionPolicy.js";

test("stores, retrieves and revokes an encryption key in Redis with a bounded TTL",async()=>{
  const values=new Map(),calls=[];
  const redis={
    async set(...args){calls.push(args);values.set(args[0],args[1]);},
    async get(key){return values.get(key)||null;},
    async del(key){return values.delete(key)?1:0;}
  };
  const store=createRedisCryptoSessionStore({redis});
  const key=Buffer.alloc(32,9),session=await store.create(key);
  assert.deepEqual(await store.getKey(session.sessionId),key);
  assert.equal(calls[0][2],"PX");
  assert.equal(calls[0][3],CRYPTO_SESSION_TTL_MS);
  assert.equal(session.expiresAt> Date.now(),true);
  assert.equal(await store.delete(session.sessionId),true);
  assert.equal(await store.getKey(session.sessionId),null);
});

test("rejects invalid keys and TTL values before writing to Redis",async()=>{
  let writes=0;
  const store=createRedisCryptoSessionStore({redis:{async set(){writes++;},async get(){return null;},async del(){return 0;} }});
  await assert.rejects(store.create(Buffer.alloc(16)),/32 bytes/);
  await assert.rejects(store.create(Buffer.alloc(32),0),/TTL/);
  await assert.rejects(store.create(Buffer.alloc(32),CRYPTO_SESSION_TTL_MS+1),/TTL/);
  assert.equal(writes,0);
});

test("returns null for missing, malformed and invalid-length Redis records",async()=>{
  const values=new Map([
    ["crypto:session:malformed","not-json"],
    ["crypto:session:short",JSON.stringify({key:Buffer.alloc(12,1).toString("base64url")})]
  ]);
  const store=createRedisCryptoSessionStore({redis:{
    async set(){},async get(key){return values.get(key)||null;},async del(){return 0;}
  }});
  assert.equal(await store.getKey("missing"),null);
  assert.equal(await store.getKey("malformed"),null);
  assert.equal(await store.getKey("short"),null);
  assert.equal(await store.getKey(""),null);
});
