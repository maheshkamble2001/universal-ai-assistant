const OUTCOMES = new Set(["VERIFIED","FAILED","NEEDS_REVIEW","CANCELLED","BLOCKED"]);
const MAX_ITEMS = 30;
function problem(message, code, statusCode=400) { throw Object.assign(new Error(message), {code,statusCode}); }
function object(value,label) { if(!value || typeof value!=="object" || Array.isArray(value)) problem(`${label} must be an object.`,"EXECUTION_LEARNING_INPUT_INVALID"); return value; }
function clean(value,label,max=1200,required=false) {
  if(value==null) { if(required) problem(`${label} is required.`,"EXECUTION_LEARNING_INPUT_INVALID"); return ""; }
  if(typeof value!=="string") problem(`${label} must be text.`,"EXECUTION_LEARNING_INPUT_INVALID");
  const result=value.trim();
  if(required&&!result) problem(`${label} is required.`,"EXECUTION_LEARNING_INPUT_INVALID");
  if(result.length>max) problem(`${label} is too long.`,"EXECUTION_LEARNING_INPUT_INVALID");
  return result;
}
function safeList(value,label) {
  if(value==null) return [];
  if(!Array.isArray(value)||value.length>MAX_ITEMS) problem(`${label} must be an array with at most ${MAX_ITEMS} entries.`,"EXECUTION_LEARNING_INPUT_INVALID");
  return value.map((item)=>clean(item,label,1000,true));
}
function normalizeStatus(value) {
  const status=clean(value,"execution status",30,true).toUpperCase();
  if(!OUTCOMES.has(status)) problem("Execution outcome is unsupported.","EXECUTION_LEARNING_INPUT_INVALID");
  return status;
}
/**
 * Turns a completed execution record into reviewable learning signals.
 * It does not write history, change policies, train models or deploy changes.
 */
export function createExecutionLearningAbility({ evaluateLearning = null } = {}) {
  if(evaluateLearning!==null && typeof evaluateLearning!=="function") throw new TypeError("Learning evaluator must be a function when provided.");
  return Object.freeze({
    async learn({ task, execution, verification=null, delivery=null, historyContext=null, requestId=null, onProgress=null }={}) {
      object(task,"task"); object(execution,"execution");
      const outcome=normalizeStatus(execution.status);
      const taskSummary=clean(task.title||task.taskSummary,"task title",300,true);
      const steps=Array.isArray(execution.results)?execution.results:[];
      if(steps.length>MAX_ITEMS) problem("Too many execution steps.","EXECUTION_LEARNING_INPUT_INVALID");
      const normalizedSteps=steps.map((item,index)=>{
        object(item,`execution result ${index+1}`);
        const status=clean(item.status,"step status",30,true).toUpperCase();
        return Object.freeze({subtaskId:clean(item.subtaskId,"subtask id",80),status,code:clean(item.code,"step code",100),durationMs:Number.isFinite(Number(item.durationMs))&&Number(item.durationMs)>=0?Number(item.durationMs):null});
      });
      const verified=verification?.status==="VERIFIED" && verification?.verified===true;
      const criteriaFailures=Number(verification?.summary?.criteriaFailed)||0;
      const criteriaUncertain=Number(verification?.summary?.criteriaUncertain)||0;
      const failures=normalizedSteps.filter(item=>item.status!=="SUCCEEDED");
      const signals=[];
      if(outcome==="VERIFIED"&&!verified) signals.push({type:"INCONSISTENT_VERIFICATION_STATE",severity:"HIGH",detail:"Execution is labelled verified but verification evidence does not confirm VERIFIED."});
      if(failures.length) signals.push({type:"EXECUTION_FAILURE_PATTERN",severity:"MEDIUM",detail:`${failures.length} of ${normalizedSteps.length} execution steps did not succeed.`});
      if(criteriaFailures) signals.push({type:"ACCEPTANCE_CRITERIA_FAILURE",severity:"HIGH",detail:`${criteriaFailures} acceptance criteria failed verification.`});
      if(criteriaUncertain) signals.push({type:"INSUFFICIENT_VERIFICATION_EVIDENCE",severity:"MEDIUM",detail:`${criteriaUncertain} acceptance criteria remain uncertain.`});
      if(outcome==="NEEDS_REVIEW") signals.push({type:"HUMAN_REVIEW_REQUIRED",severity:"MEDIUM",detail:"Execution requires human review before it can be treated as successful."});
      if(outcome==="BLOCKED") signals.push({type:"BLOCKING_CONDITION",severity:"MEDIUM",detail:"Execution was blocked by a prerequisite, resource or authorization condition."});
      const reportProgress=async(progress,stage)=>{try{await onProgress?.({progress,stage});}catch{/* telemetry is non-critical */}};
      await reportProgress(15,"Collecting execution outcomes");
      let evaluatorResult=null, evaluatorStatus="NOT_CONFIGURED";
      if(evaluateLearning) {
        try {
          evaluatorResult=await evaluateLearning({
            task:{title:taskSummary,description:clean(task.description,"task description",3000)},
            outcome, verified, steps:normalizedSteps, signals,
            verification:verification?{status:clean(verification.status,"verification status",40),summary:verification.summary||{}}:null,
            delivery:delivery?{status:clean(delivery.status,"delivery status",60)}:null,
            historyContext, requestId
          });
          object(evaluatorResult,"learning evaluation");
          evaluatorStatus="AVAILABLE";
        } catch(error) {
          evaluatorStatus="UNAVAILABLE";
          evaluatorResult=null;
        }
      }
      await reportProgress(85,"Preparing reviewable learning proposals");
      const proposals=[];
      if(failures.length) proposals.push({type:"RESOURCE_OR_STEP_REVIEW",description:"Review failed steps and their resource/tool outcomes before changing execution configuration.",requiresHumanApproval:true});
      if(criteriaUncertain) proposals.push({type:"VERIFICATION_IMPROVEMENT",description:"Improve evidence collection for criteria that could not be verified.",requiresHumanApproval:false});
      if(outcome==="VERIFIED"&&verified) proposals.push({type:"SUCCESS_PATTERN_CANDIDATE",description:"This successful execution may be used as a reference pattern after review.",requiresHumanApproval:true});
      const evaluatorProposals=Array.isArray(evaluatorResult?.proposals)?evaluatorResult.proposals.slice(0,10).map(item=>{
        object(item,"learning proposal");
        return Object.freeze({type:clean(item.type,"proposal type",80,true),description:clean(item.description,"proposal description",1000,true),requiresHumanApproval:true});
      }):[];
      await reportProgress(100,"Learning analysis complete");
      return Object.freeze({
        analyzed:true, outcome, verificationConfirmed:verified,
        summary:Object.freeze({stepsTotal:normalizedSteps.length,stepsNotSuccessful:failures.length,signals:signals.length,proposals:proposals.length+evaluatorProposals.length}),
        signals:Object.freeze(signals.map(item=>Object.freeze(item))),
        proposals:Object.freeze([...proposals,...evaluatorProposals]),
        evaluatorStatus,
        history:Object.freeze({persisted:false,source:"provided-execution-context"}),
        governance:Object.freeze({
          automaticModelTraining:false, automaticPolicyChanges:false, automaticResourceChanges:false,
          automaticCodeChanges:false, automaticDeployment:false, humanApprovalRequiredForChanges:true,
          executionRecordsMutated:false
        })
      });
    }
  });
}
