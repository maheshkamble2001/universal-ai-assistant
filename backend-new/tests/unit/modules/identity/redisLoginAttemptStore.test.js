import test from "node:test";
import assert from "node:assert/strict";
import {createRedisLoginAttemptStore} from "../../../../src/modules/identity/infrastructure/redisLoginAttemptStore.js";

function createFakeRedis(){
 const values=new Map(),ttls=new Map();
 return {
  values,
  async get(key){return values.get(key)??null;},
  async incr(key){const value=(Number(values.get(key))||0)+1;values.set(key,String(value));return value;},
  async expire(key,seconds){ttls.set(key,seconds);return 1;},
  async ttl(key){return ttls.get(key)??-2;},
  async del(key){values.delete(key);ttls.delete(key);return 1;}
 };
}

test("login attempt store hashes account identifiers and locks after the configured limit",async()=>{
 const redis=createFakeRedis();
 const store=createRedisLoginAttemptStore({redis,limit:2,windowSeconds:900});
 const first=await store.recordFailure(" TEST@example.com ");
 assert.equal(first.locked,false);
 const second=await store.recordFailure("test@example.com");
 assert.equal(second.locked,true);
 const key=[...redis.values.keys()][0];
 assert.equal(key.includes("test@example.com"),false);
 assert.equal((await store.getStatus("Test@Example.com")).locked,true);
});

test("login attempt store clears failures after successful authentication",async()=>{
 const redis=createFakeRedis();
 const store=createRedisLoginAttemptStore({redis,limit:2,windowSeconds:900});
 await store.recordFailure("test@example.com");
 await store.clear("TEST@example.com");
 assert.deepEqual(await store.getStatus("test@example.com"),{locked:false,attempts:0,retryAfterSeconds:0});
});
