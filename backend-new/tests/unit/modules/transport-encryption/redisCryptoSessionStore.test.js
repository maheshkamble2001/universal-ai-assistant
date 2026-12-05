import test from "node:test";
import assert from "node:assert/strict";
import {createRedisCryptoSessionStore} from "../../../../src/modules/transport-encryption/infrastructure/redisCryptoSessionStore.js";
import {CRYPTO_SESSION_TTL_MS,MAX_CRYPTO_SESSIONS} from "../../../../src/modules/transport-encryption/domain/encryptionPolicy.js";

function createRedisMock(){
  const values=new Map(),indexes=new Map(),calls=[];
  return {
    values,calls,
    async eval(_script,keyCount,indexKey,sessionKey,now,max,ttl,id,stored){
      calls.push({keyCount,indexKey,sessionKey,now,max,ttl,id,stored});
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

test("stores, retrieves and revokes an encryption key in Redis with a bounded TTL",async()=>{
  const redis=createRedisMock(),store=createRedisCryptoSessionStore({redis,masterKey:Buffer.alloc(32,4)});
  const key=Buffer.alloc(32,9),session=await store.create(key);
  assert.deepEqual(await store.getKey(session.sessionId),key);
  assert.equal(redis.calls[0].keyCount,2);
  assert.equal(redis.calls[0].ttl,CRYPTO_SESSION_TTL_MS);
  assert.equal(session.expiresAt>Date.now(),true);
  assert.equal(await store.delete(session.sessionId),true);
  assert.equal(await store.getKey(session.sessionId),null);
});

test("rejects invalid keys and TTL values before writing to Redis",async()=>{
  const redis=createRedisMock(),store=createRedisCryptoSessionStore({redis,masterKey:Buffer.alloc(32,4)});
  await assert.rejects(store.create(Buffer.alloc(16)),/32 bytes/);
  await assert.rejects(store.create(Buffer.alloc(32),0),/TTL/);
  await assert.rejects(store.create(Buffer.alloc(32),CRYPTO_SESSION_TTL_MS+1),/TTL/);
  assert.equal(redis.calls.length,0);
});

test("enforces the maximum active session count atomically",async()=>{
  const redis=createRedisMock(),store=createRedisCryptoSessionStore({redis,masterKey:Buffer.alloc(32,4),maxSessions:1});
  const first=await store.create(Buffer.alloc(32,1));
  await assert.rejects(store.create(Buffer.alloc(32,2)),error=>error.code==="CRYPTO_SESSION_LIMIT");
  assert.equal(await store.delete(first.sessionId),true);
  const next=await store.create(Buffer.alloc(32,3));
  assert.ok(next.sessionId);
});

test("rejects invalid maximum session configuration",()=>{
  const redis=createRedisMock();
  assert.throws(()=>createRedisCryptoSessionStore({redis,masterKey:Buffer.alloc(32,4),maxSessions:0}),/maxSessions/);
  assert.throws(()=>createRedisCryptoSessionStore({redis,masterKey:Buffer.alloc(32,4),maxSessions:MAX_CRYPTO_SESSIONS+1}),/maxSessions/);
});

test("returns null for missing, malformed and invalid-length Redis records",async()=>{
  const redis=createRedisMock();
  redis.values.set("crypto:session:malformed","not-json");
  redis.values.set("crypto:session:short",JSON.stringify({key:Buffer.alloc(12,1).toString("base64url")}));
  const store=createRedisCryptoSessionStore({redis,masterKey:Buffer.alloc(32,4)});
  assert.equal(await store.getKey("missing"),null);
  assert.equal(await store.getKey("malformed"),null);
  assert.equal(await store.getKey("short"),null);
  assert.equal(await store.getKey(""),null);
});

test("requires a 32-byte backend master key and stores only authenticated ciphertext",async()=>{
 const redis=createRedisMock(),masterKey=Buffer.alloc(32,6),store=createRedisCryptoSessionStore({redis,masterKey});
 const sessionKey=Buffer.alloc(32,8),session=await store.create(sessionKey);
 const raw=redis.values.get("crypto:session:"+session.sessionId);
 assert.equal(raw.includes(sessionKey.toString("base64url")),false);
 assert.deepEqual(await store.getKey(session.sessionId),sessionKey);
 const record=JSON.parse(raw);record.tag=Buffer.alloc(16,0).toString("base64url");redis.values.set("crypto:session:"+session.sessionId,JSON.stringify(record));
 assert.equal(await store.getKey(session.sessionId),null);
 assert.throws(()=>createRedisCryptoSessionStore({redis}),/ENCRYPTION_KEY/);
});
