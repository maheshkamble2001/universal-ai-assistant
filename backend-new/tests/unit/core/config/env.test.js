import test from "node:test";import assert from "node:assert/strict";import {loadConfig} from "../../../../src/core/config/env.js";
test("loads defaults and CORS",()=>{const c=loadConfig({CORS_ORIGINS:"https://a.test, http://localhost:5173"});assert.equal(c.port,5001);assert.deepEqual(c.corsOrigins,["https://a.test","http://localhost:5173"]);assert.equal(c.encryptionEnabled,false);});
test("reads single encryption toggle",()=>{assert.equal(loadConfig({ENCRYPTION_ENABLED:"true"}).encryptionEnabled,true);assert.equal(loadConfig({ENCRYPTION_ENABLED:"false"}).encryptionEnabled,false);});
test("rejects invalid encryption toggle",()=>assert.throws(()=>loadConfig({ENCRYPTION_ENABLED:"yes"}),/ENCRYPTION_ENABLED/));
test("rejects invalid port",()=>assert.throws(()=>loadConfig({PORT:"70000"}),/PORT must be/));
