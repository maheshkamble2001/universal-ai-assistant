import test from "node:test";
import assert from "node:assert/strict";
import {createCorsOptions} from "../../../../src/core/security/corsPolicy.js";
test("allows missing and allowlisted origins",async()=>{const p=createCorsOptions(["https://ok.example"]);for(const origin of [undefined,"https://ok.example"])await new Promise((resolve,reject)=>p.origin(origin,(e,v)=>e?reject(e):(assert.equal(v,true),resolve())));});
test("rejects unknown origins",async()=>{const p=createCorsOptions(["https://ok.example"]);await assert.rejects(()=>new Promise((resolve,reject)=>p.origin("https://bad.example",e=>e?reject(e):resolve())),/not allowed/);});
