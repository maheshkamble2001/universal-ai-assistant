import test from "node:test";
import assert from "node:assert/strict";
import {createInMemoryCryptoSessionStore} from "../../../../src/modules/transport-encryption/infrastructure/inMemoryCryptoSessionStore.js";

test("stores and returns the authenticated owner with an in-memory crypto session",async()=>{
 const store=createInMemoryCryptoSessionStore();
 const key=Buffer.alloc(32,7),session=await store.create(key,undefined,42);
 const record=await store.getSession(session.sessionId);
 assert.deepEqual(record.key,key);
 assert.equal(record.userId,42);
 await store.close();
 assert.equal(await store.getSession(session.sessionId),null);
});

test("keeps anonymous bootstrap sessions explicitly unbound",async()=>{
 const store=createInMemoryCryptoSessionStore();
 const session=await store.create(Buffer.alloc(32,8));
 assert.equal((await store.getSession(session.sessionId)).userId,null);
 await store.close();
});

test("rejects invalid owner ids for in-memory sessions",async()=>{
 const store=createInMemoryCryptoSessionStore();
 await assert.rejects(store.create(Buffer.alloc(32,1),undefined,0),/userId/);
 await store.close();
});
