import test from "node:test";
import assert from "node:assert/strict";
import {createResourceDiscoveryAbility} from "../../../../../src/modules/ai/application/createResourceDiscoveryAbility.js";
const sample={candidates:[
{domain:"AI_PROVIDERS_AND_MODELS",name:"Reasoning model provider",capability:"advanced-reasoning",description:"Provides advanced reasoning",useCases:["complex planning"],relevance:"GENERAL_CAPABILITY",priority:"HIGH"},
{domain:"TOOLS_AND_INTEGRATIONS",name:"Browser automation",capability:"browser-automation",description:"Automates approved browser workflows",useCases:["web workflows"],relevance:"FUTURE_OPTION",priority:"MEDIUM"}
]};
function setup(response=sample){const calls=[];return {ability:createResourceDiscoveryAbility({mainAIService:{generate:async input=>{calls.push(input);return {reply:JSON.stringify(response)};}}}),calls};}
test("discovers reusable resources beyond the current task and prepares Admin requests",async()=>{const {ability,calls}=setup();const result=await ability.discover({task:"Create a report"});assert.equal(result.scope,"GLOBAL_RESOURCE_ECOSYSTEM");assert.equal(result.candidates.length,2);assert.equal(result.adminCollectionRequests.length,2);assert.equal(result.adminCollectionRequests[0].status,"ADMIN_REVIEW_REQUIRED");assert.equal(result.policy.adminCollectsAndConfigures,true);assert.equal(result.policy.resourcesAutomaticallyAssigned,false);assert.match(calls[0].message,/NOT limited to the current task/);});
test("passes existing capabilities to discovery to reduce duplicates",async()=>{const {ability,calls}=setup();await ability.discover({existingCapabilities:["browser automation"]});assert.match(calls[0].message,/browser automation/);});
test("rejects unsupported resource domains",async()=>{const {ability}=setup({candidates:[{...sample.candidates[0],domain:"UNKNOWN"}]});await assert.rejects(()=>ability.discover(),{code:"RESOURCE_DISCOVERY_RESPONSE_INVALID"});});
test("rejects malformed AI response",async()=>{const ability=createResourceDiscoveryAbility({mainAIService:{generate:async()=>({reply:"not json"})}});await assert.rejects(()=>ability.discover(),{code:"RESOURCE_DISCOVERY_MALFORMED"});});
test("requires Main AI service",()=>{assert.throws(()=>createResourceDiscoveryAbility(),/Main AI service is required/);});
