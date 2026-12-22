import test from "node:test";
import assert from "node:assert/strict";
import {createTransportEncryption} from "../../../../src/modules/transport-encryption/index.js";

test("uses Redis for encrypted sessions when Redis is connected",async()=>{
 const calls=[];
 const redis={
  async zremrangebyscore(...args){calls.push(["zremrangebyscore",...args]);},
  async zcard(...args){calls.push(["zcard",...args]);return 0;}
 };
 const runtime=createTransportEncryption({
  enabled:true,
  masterKey:Buffer.alloc(32,7),
  encryptionContext:"test:transport",
  redis,
  isProduction:true
 });
 const stats=await runtime.getSessionStats();
 assert.equal(stats.activeSessions,0);
 assert.equal(calls.length,2);
 await runtime.close();
});

test("rejects production encrypted sessions without Redis",()=>{
 assert.throws(()=>createTransportEncryption({
  enabled:true,
  masterKey:Buffer.alloc(32,7),
  encryptionContext:"test:transport",
  isProduction:true
 }),/Redis client is required/);
});

test("keeps the existing in-memory session store for development without Redis",async()=>{
 const runtime=createTransportEncryption({
  enabled:true,
  masterKey:Buffer.alloc(32,7),
  encryptionContext:"test:transport",
  isProduction:false
 });
 const stats=await runtime.getSessionStats();
 assert.equal(stats.storage,"in-memory");
 await runtime.close();
});
