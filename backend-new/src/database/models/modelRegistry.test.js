import test from "node:test";
import assert from "node:assert/strict";
import {createApplicationModelRegistry} from "./modelRegistry.js";
test("waits until all three assigned databases are connected",()=>{
 const states=new Map([["neon","CONNECTED"],["prisma","DISCONNECTED"],["supabase","CONNECTED"]]);
 const runtime={statuses:()=>[...states].map(([id,status])=>({id,status})),getSequelize:id=>({id})};
 let calls=0;const registry=createApplicationModelRegistry({databaseRuntime:runtime,registerModels:()=>{calls++;return {ready:true};}});
 assert.deepEqual(registry.initialize(),{status:"WAITING_FOR_DATABASES",unavailable:["prisma"]});
 assert.equal(calls,0);states.set("prisma","CONNECTED");
 const result=registry.initialize();assert.equal(result.status,"REGISTERED");assert.deepEqual(result.models,{ready:true});assert.equal(calls,1);
 assert.equal(registry.initialize().models,result.models);assert.equal(calls,1);
});
test("does not register models if a required database is missing",()=>{
 const runtime={statuses:()=>[{id:"neon",status:"CONNECTED"},{id:"prisma",status:"CONNECTED"}],getSequelize:()=>({})};
 const registry=createApplicationModelRegistry({databaseRuntime:runtime,registerModels:()=>{throw new Error("must not run");}});
 assert.deepEqual(registry.initialize(),{status:"WAITING_FOR_DATABASES",unavailable:["supabase"]});
});
