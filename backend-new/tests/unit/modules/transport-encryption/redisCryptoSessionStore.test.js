import test from "node:test";
import assert from "node:assert/strict";
import {createRedisCryptoSessionStore} from "../../../../src/modules/transport-encryption/infrastructure/redisCryptoSessionStore.js";
test("stores, retrieves and revokes an encryption key in Redis",async()=>{
  const values=new Map();const redis={async set(k,v){values.set(k,v);},async get(k){return values.get(k)||null;},async del(k){return values.delete(k)?1:0;}};
  const store=createRedisCryptoSessionStore({redis});const key=Buffer.alloc(32,9);const session=await store.create(key);
  assert.deepEqual(await store.getKey(session.sessionId),key);assert.equal(await store.delete(session.sessionId),true);assert.equal(await store.getKey(session.sessionId),null);
});
