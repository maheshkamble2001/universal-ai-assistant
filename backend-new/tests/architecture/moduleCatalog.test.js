import test from "node:test";import assert from "node:assert/strict";import {MODULE_CATALOG,getModuleDefinition} from "../../src/app/moduleCatalog.js";
const ids=["identity","authorization","approvals","ai","provider-registry","conversations","knowledge","storage","notifications","settings","audit","automation","database-management","attendance"];
test("catalog declares all feature modules with standard layers",()=>{assert.deepEqual(MODULE_CATALOG.map(x=>x.id),ids);for(const x of MODULE_CATALOG)assert.deepEqual(x.layers,["api","application","domain","infrastructure"]);});
test("catalog lookup handles unknown modules",()=>{assert.equal(getModuleDefinition("identity").id,"identity");assert.equal(getModuleDefinition("unknown"),null);});
