import test from "node:test";
import assert from "node:assert/strict";
import {loadConfig} from "../../../../src/core/config/env.js";
test("loads defaults and normalized CORS origins",()=>{const c=loadConfig({CORS_ORIGINS:"https://app.example, http://localhost:5173"});assert.equal(c.port,5001);assert.deepEqual(c.corsOrigins,["https://app.example","http://localhost:5173"]);assert.equal(c.isProduction,false);});
test("rejects invalid ports",()=>assert.throws(()=>loadConfig({PORT:"70000"}),/PORT must be/));
