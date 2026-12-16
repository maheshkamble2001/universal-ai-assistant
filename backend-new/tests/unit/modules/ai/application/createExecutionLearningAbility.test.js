import test from "node:test";
import assert from "node:assert/strict";
import { createExecutionLearningAbility } from "../../../../../src/modules/ai/application/createExecutionLearningAbility.js";
const task={title:"Prepare quarterly report",description:"Create a report from approved data."};
const execution={status:"VERIFIED",results:[{subtaskId:"s1",status:"SUCCEEDED",durationMs:120}]};
const verification={status:"VERIFIED",verified:true,summary:{criteriaFailed:0,criteriaUncertain:0}};
test("identifies a successful execution as a reviewable pattern, not automatic training",async()=>{
 const result=await createExecutionLearningAbility().learn({task,execution,verification});
 assert.equal(result.analyzed,true); assert.equal(result.verificationConfirmed,true);
 assert.equal(result.proposals[0].type,"SUCCESS_PATTERN_CANDIDATE");
 assert.equal(result.governance.automaticModelTraining,false);
 assert.equal(result.history.persisted,false);
});
test("creates failure and verification improvement signals",async()=>{
 const result=await createExecutionLearningAbility().learn({task,execution:{status:"FAILED",results:[{subtaskId:"s1",status:"FAILED",code:"TOOL_TIMEOUT"}]},verification:{status:"NEEDS_REVIEW",verified:false,summary:{criteriaFailed:1,criteriaUncertain:2}}});
 assert.equal(result.signals.some(x=>x.type==="EXECUTION_FAILURE_PATTERN"),true);
 assert.equal(result.signals.some(x=>x.type==="ACCEPTANCE_CRITERIA_FAILURE"),true);
 assert.equal(result.signals.some(x=>x.type==="INSUFFICIENT_VERIFICATION_EVIDENCE"),true);
 assert.equal(result.governance.automaticPolicyChanges,false);
});
test("does not trust a VERIFIED execution without verified evidence",async()=>{
 const result=await createExecutionLearningAbility().learn({task,execution,verification:{status:"NEEDS_REVIEW",verified:false}});
 assert.equal(result.verificationConfirmed,false);
 assert.equal(result.signals[0].type,"INCONSISTENT_VERIFICATION_STATE");
});
test("accepts optional evaluator proposals only as approval-gated suggestions",async()=>{
 const ability=createExecutionLearningAbility({evaluateLearning:async()=>({proposals:[{type:"RETRY_POLICY_REVIEW",description:"Review retry strategy."}]})});
 const result=await ability.learn({task,execution:{status:"FAILED",results:[]}});
 assert.equal(result.evaluatorStatus,"AVAILABLE");
 assert.equal(result.proposals.at(-1).requiresHumanApproval,true);
});
test("degrades safely when evaluator is unavailable",async()=>{
 const ability=createExecutionLearningAbility({evaluateLearning:async()=>{throw new Error("offline");}});
 const result=await ability.learn({task,execution:{status:"BLOCKED",results:[]}});
 assert.equal(result.evaluatorStatus,"UNAVAILABLE");
 assert.equal(result.signals[0].type,"BLOCKING_CONDITION");
});
test("rejects malformed inputs and unsupported outcomes",async()=>{
 const ability=createExecutionLearningAbility();
 await assert.rejects(()=>ability.learn({task,execution:{status:"DONE",results:[]}}),{code:"EXECUTION_LEARNING_INPUT_INVALID"});
 await assert.rejects(()=>ability.learn({task:{},execution:{status:"FAILED",results:[]}}),{code:"EXECUTION_LEARNING_INPUT_INVALID"});
});
test("progress callback failures do not interrupt learning analysis",async()=>{
 const result=await createExecutionLearningAbility().learn({task,execution,verification,onProgress:()=>{throw new Error("offline");}});
 assert.equal(result.analyzed,true);
});
