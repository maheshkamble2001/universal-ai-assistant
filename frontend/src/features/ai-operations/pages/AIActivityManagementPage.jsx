import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

function Metric({ label, value }) {
  return <article className="rounded-2xl border border-border bg-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value}</p></article>;
}
export default function AIActivityManagementPage() {
  const [items,setItems]=useState([]),[total,setTotal]=useState(0),[search,setSearch]=useState(""),[actorType,setActorType]=useState(""),[outcome,setOutcome]=useState(""),[limit,setLimit]=useState("50"),[offset,setOffset]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(""),[expandedId,setExpandedId]=useState(null);
  const [performance,setPerformance]=useState(null),[performanceDays,setPerformanceDays]=useState("30"),[performanceLoading,setPerformanceLoading]=useState(true),[performanceError,setPerformanceError]=useState("");
  const [recommendationData,setRecommendationData]=useState(null),[recommendationsLoading,setRecommendationsLoading]=useState(true),[recommendationsError,setRecommendationsError]=useState("");
  const loadRecommendations=useCallback(async()=>{
    setRecommendationsLoading(true);setRecommendationsError("");
    try{
      const result=await apiRequest(`/task-collections/aether/abilities/improvement-recommendations?days=${performanceDays}`);
      if(!result?.success||!result.data)throw new Error(result?.message||"Unable to load improvement recommendations.");
      setRecommendationData(result.data);
    }catch(err){setRecommendationsError(err.message||"Unable to load improvement recommendations.");}
    finally{setRecommendationsLoading(false);}
  },[performanceDays]);
  const loadPerformance=useCallback(async()=>{
    setPerformanceLoading(true);setPerformanceError("");
    try{
      const result=await apiRequest(`/task-collections/aether/abilities/performance?days=${performanceDays}`);
      if(!result?.success||!result.data)throw new Error(result?.message||"Unable to load Aether performance.");
      setPerformance(result.data);
    }catch(err){setPerformanceError(err.message||"Unable to load Aether performance.");}
    finally{setPerformanceLoading(false);}
  },[performanceDays]);
  const [decisionReasons,setDecisionReasons]=useState({}),[decisionLoadingId,setDecisionLoadingId]=useState(null),[decisionNotice,setDecisionNotice]=useState(""),[createdImplementationTaskId,setCreatedImplementationTaskId]=useState(null);
  const [createdRecommendationId,setCreatedRecommendationId]=useState(null),[scopeManifestText,setScopeManifestText]=useState(""),[scopeSubmitting,setScopeSubmitting]=useState(false);
  const decideRecommendation=useCallback(async(item,decision)=>{
    setDecisionLoadingId(item.id);setDecisionNotice("");
    try{
      const result=await apiRequest(`/task-collections/aether/abilities/improvement-recommendations/${encodeURIComponent(item.id)}/decision`,{
        method:"POST",
        body:{decision,days:Number(performanceDays),reason:decisionReasons[item.id]||""}
      });
      if(!result?.success)throw new Error(result?.message||"Unable to record recommendation decision.");
      const taskId=result.data?.implementationTask?.id;
      setCreatedImplementationTaskId(decision==="ACCEPT"&&taskId?taskId:null);
      setCreatedRecommendationId(decision==="ACCEPT"&&taskId?item.id:null);
      setScopeManifestText("");
      setDecisionNotice(decision==="ACCEPT"?`Accepted. Implementation task #${taskId} created.`:decision==="REJECT"?"Recommendation rejected and recorded.":"Recommendation deferred; it remains pending in Approval Center.");
      await loadRecommendations();
    }catch(err){setDecisionNotice(err.message||"Recommendation decision failed.");}
    finally{setDecisionLoadingId(null);}
  },[performanceDays,decisionReasons,loadRecommendations]);
  const submitChangeScope=useCallback(async()=>{
    if(!createdImplementationTaskId||!createdRecommendationId)return;
    let scopeManifest;
    try{scopeManifest=JSON.parse(scopeManifestText);}catch{setDecisionNotice("Change scope must be valid JSON. Please correct the manifest and try again.");return;}
    setScopeSubmitting(true);setDecisionNotice("");
    try{
      const result=await apiRequest(`/task-collections/aether/implementations/${encodeURIComponent(createdImplementationTaskId)}/change-scope`,{
        method:"POST",
        body:{recommendationId:createdRecommendationId,scopeManifest}
      });
      if(!result?.success)throw new Error(result?.message||"Unable to submit change scope.");
      setDecisionNotice("Change scope submitted for separate Admin approval. Implementation remains blocked until that request is approved.");
      setScopeManifestText("");
    }catch(err){setDecisionNotice(err.message||"Change scope submission failed.");}
    finally{setScopeSubmitting(false);}
  },[createdImplementationTaskId,createdRecommendationId,scopeManifestText]);
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const query=new URLSearchParams({limit,offset:String(offset),module:"AI"});
      if(search.trim())query.set("search",search.trim());if(actorType)query.set("actorType",actorType);if(outcome)query.set("outcome",outcome);
      const result=await apiRequest(`/admin/activity-management?${query.toString()}`);
      if(!result?.success||!result.data)throw new Error(result?.message||"Unable to load activity records.");
      setItems(Array.isArray(result.data.items)?result.data.items:[]);setTotal(Number(result.data.total)||0);
    }catch(err){setError(err.message||"Unable to load activity records.");}finally{setLoading(false);}
  },[limit,offset,search,actorType,outcome]);
  useEffect(()=>{load();},[load]);
  useEffect(()=>{loadPerformance();},[loadPerformance]);
  useEffect(()=>{loadRecommendations();},[loadRecommendations]);
  const userCount=new Set(items.filter(x=>x.actor?.type==="USER").map(x=>x.actor.id)).size;
  const failedCount=items.filter(x=>x.outcome!=="SUCCESS").length;
  return <AdminPageContainer>
    <PageHeader title="AI & Aether Activity Management" description="Chat AI activity history and Aether ability execution performance, retries, failures, quality checks, and execution duration." actions={<div className="flex gap-2"><button type="button" onClick={()=>{loadPerformance();loadRecommendations();}} disabled={performanceLoading||recommendationsLoading} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50">Refresh performance & recommendations</button><button type="button" onClick={load} disabled={loading} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50">Refresh activity</button></div>}/>
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Aether Ability Performance</h2><p className="text-xs text-muted-foreground">Aggregate metrics from existing Aether audit records. No generated content is displayed.</p></div>
        <label className="text-xs font-semibold text-muted-foreground">Time window<select value={performanceDays} onChange={e=>setPerformanceDays(e.target.value)} className="ml-2 rounded-xl border border-border bg-background px-3 py-2 text-sm"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label></div>
      {performanceError&&<ErrorState message={performanceError} onRetry={loadPerformance}/>}
      {performanceLoading?<LoadingState message="Calculating Aether ability performance..."/>:performance&&<>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><Metric label="Ability starts" value={performance.totals?.started??0}/><Metric label="Completed" value={performance.totals?.completed??0}/><Metric label="Failed" value={performance.totals?.failed??0}/><Metric label="Retries" value={performance.totals?.retries??0}/><Metric label="Success rate" value={performance.totals?.successRate==null?"—":`${performance.totals.successRate}%`}/></div>
        {performance.abilities?.length?<div className="overflow-x-auto rounded-xl border border-border"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="p-3">Ability</th><th className="p-3">Started</th><th className="p-3">Completed</th><th className="p-3">Failed</th><th className="p-3">Success</th><th className="p-3">Avg. duration</th><th className="p-3">Retries</th><th className="p-3">Quality rejects</th><th className="p-3">Blocked</th></tr></thead><tbody>{performance.abilities.map(item=><tr key={item.abilityId} className="border-t border-border"><td className="p-3 font-semibold">{item.abilityName}</td><td className="p-3 tabular-nums">{item.started}</td><td className="p-3 tabular-nums">{item.completed}</td><td className="p-3 tabular-nums">{item.failed}</td><td className="p-3 tabular-nums">{item.successRate==null?"—":`${item.successRate}%`}</td><td className="p-3 tabular-nums">{item.averageDurationMs==null?"—":`${item.averageDurationMs} ms`}</td><td className="p-3 tabular-nums">{item.retries}</td><td className="p-3 tabular-nums">{item.qualityRejected}</td><td className="p-3 tabular-nums">{item.blocked}</td></tr>)}</tbody></table></div>:<p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No Aether ability execution events found for this period.</p>}
        <p className="text-xs text-muted-foreground">Audit records read: {performance.sourceRecordsRead} · {performance.sourceMayBeTruncated?"Latest audit source is capped; older records may be omitted.":"Source scan is within the configured limit."} · Success rate excludes abilities without a completed or failed event.</p>
      </>}
    </section>
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Aether Improvement Recommendations</h2><p className="text-xs text-muted-foreground">Evidence-based suggestions derived from measured execution signals. No changes are applied automatically.</p></div>
        <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-rose-500/10 px-3 py-1 font-semibold text-rose-700">High: {recommendationData?.summary?.high??0}</span><span className="rounded-full bg-amber-500/10 px-3 py-1 font-semibold text-amber-700">Medium: {recommendationData?.summary?.medium??0}</span><span className="rounded-full bg-muted px-3 py-1 font-semibold">Low: {recommendationData?.summary?.low??0}</span></div></div>
      {recommendationsError&&<ErrorState message={recommendationsError} onRetry={loadRecommendations}/>}
      {decisionNotice&&<div role="status" className="rounded-lg border border-border bg-muted/40 p-3 text-sm"><p>{decisionNotice}</p>{createdImplementationTaskId&&<Link to="/admin/human-activity/tasks" className="mt-2 inline-flex font-semibold text-primary underline underline-offset-2">Open Task Management to track task #{createdImplementationTaskId}</Link>}</div>}
      {createdImplementationTaskId&&createdRecommendationId&&<div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
        <div><h3 className="font-semibold">Submit implementation change scope</h3><p className="mt-1 text-xs text-muted-foreground">After the scope-discovery task is completed, paste its structured manifest JSON here. Master Admin submission creates a separate AETHER_CHANGE_SCOPE request; it does not approve or execute the changes.</p></div>
        <textarea value={scopeManifestText} onChange={event=>setScopeManifestText(event.target.value)} rows={12} maxLength={30000} placeholder={`{
  "scopeReady": true,
  "affectedFiles": [{"path":"backend-new/src/...","reason":"Why this file changes","evidence":"Repository evidence"}],
  "affectedModules": ["Module name"],
  "currentBehavior": "Current behavior",
  "proposedBehavior": "Proposed behavior",
  "tests": ["Exact test command or test file"],
  "resources": [{"assignmentId": 1, "operation": "UPDATE_FILE", "access": "WRITE", "purpose": "Why this exact assigned operation is required"}],
  "schemaImpact": "NONE or exact migration impact",
  "risks": ["Risk and mitigation"],
  "implementationSteps": ["Step 1"],
  "acceptanceCriteria": ["Measurable acceptance criterion"],
  "rollbackSteps": ["Rollback step"],
  "postChangeVerification": ["Verification step"]
}`} className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"/>
        <button type="button" onClick={submitChangeScope} disabled={scopeSubmitting||!scopeManifestText.trim()} className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{scopeSubmitting?"Submitting...":"Submit scope for Admin approval"}</button>
      </div>}
      {recommendationsLoading?<LoadingState message="Generating evidence-based improvement recommendations..."/>:recommendationData&&<>
        {recommendationData.recommendations?.length?<div className="grid gap-3 xl:grid-cols-2">{recommendationData.recommendations.map(item=><article key={item.id} className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs text-muted-foreground">{item.abilityName} · Ability {item.abilityId}</p><h3 className="mt-1 font-semibold">{item.issue}</h3></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.priority==="HIGH"?"bg-rose-500/10 text-rose-700":item.priority==="MEDIUM"?"bg-amber-500/10 text-amber-700":"bg-muted text-muted-foreground"}`}>{item.priority}</span></div>
          <p className="text-sm leading-6 text-foreground">{item.proposedChange}</p>
          <div><p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Evidence</p><div className="flex flex-wrap gap-2">{item.evidence.map((evidence,index)=><span key={`${evidence.metric}-${index}`} className="rounded-lg bg-muted px-2 py-1 text-xs">{evidence.metric}: {typeof evidence.value==="object"?JSON.stringify(evidence.value):String(evidence.value)}</span>)}</div></div>
          <details className="rounded-lg border border-border p-3"><summary className="cursor-pointer text-sm font-semibold">Validation plan & safeguards</summary><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">{item.validationPlan.map((step,index)=><li key={index}>{step}</li>)}</ol><p className="mt-3 text-xs text-muted-foreground">Risk: {item.risk} · Confidence: {item.confidence} · Manual approval required</p></details>
          <label className="block text-xs font-semibold text-muted-foreground">Admin note (optional)<textarea value={decisionReasons[item.id]||""} onChange={event=>setDecisionReasons(current=>({...current,[item.id]:event.target.value}))} maxLength={2000} rows={2} placeholder="Reason or implementation guidance..." className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"/></label>
          <div className="flex flex-wrap gap-2"><button type="button" disabled={decisionLoadingId===item.id} onClick={()=>decideRecommendation(item,"ACCEPT")} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{decisionLoadingId===item.id?"Saving...":"Accept & create task"}</button><button type="button" disabled={decisionLoadingId===item.id} onClick={()=>decideRecommendation(item,"DEFER")} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">Defer</button><button type="button" disabled={decisionLoadingId===item.id} onClick={()=>decideRecommendation(item,"REJECT")} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Reject</button></div>
        </article>)}</div>:<p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No actionable improvement recommendations for this time window. More execution evidence may be needed.</p>}
        <p className="text-xs text-muted-foreground">Method: deterministic metric rules · Source records: {recommendationData.sourceRecordsRead} · {recommendationData.sourceMayBeTruncated?"Audit source is capped; recommendations may omit older events.":"Audit source scan is within the configured limit."} · Every recommendation requires manual review; no prompt, code, resource or deployment changes are made.</p>
      </>}
    </section>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Records in page" value={items.length}/><Metric label="Matching records" value={total}/><Metric label="Users represented" value={userCount}/><Metric label="Failed actions in page" value={failedCount}/></div>
    <section className="rounded-2xl border border-border bg-card p-4"><div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_170px_170px_130px_auto] md:items-end">
      <label className="text-xs font-semibold text-muted-foreground">Search actor, action or endpoint<input value={search} onChange={e=>{setSearch(e.target.value);setOffset(0);}} onKeyDown={e=>{if(e.key==="Enter")load();}} placeholder="Search activity..." className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"/></label>
      <label className="text-xs font-semibold text-muted-foreground">Actor<select value={actorType} onChange={e=>{setActorType(e.target.value);setOffset(0);}} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="">All actors</option><option value="USER">User</option><option value="AI">AI</option><option value="SYSTEM">System</option><option value="ANONYMOUS">Anonymous</option></select></label>
      <label className="text-xs font-semibold text-muted-foreground">Outcome<select value={outcome} onChange={e=>{setOutcome(e.target.value);setOffset(0);}} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="">All outcomes</option><option value="SUCCESS">Success</option><option value="FAILURE">Failure</option></select></label>
      <label className="text-xs font-semibold text-muted-foreground">Page size<select value={limit} onChange={e=>{setLimit(e.target.value);setOffset(0);}} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="25">25</option><option value="50">50</option><option value="100">100</option></select></label>
      <button type="button" onClick={load} disabled={loading} className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Apply</button>
    </div></section>
    {error&&<ErrorState message={error} onRetry={load}/>}
    {loading?<LoadingState message="Loading Chat AI activity records..."/>:items.length===0?<section className="rounded-2xl border border-border bg-card p-10 text-center"><h2 className="font-semibold">No activity records found</h2><p className="mt-1 text-sm text-muted-foreground">Chat AI activity will appear here after it is recorded.</p></section>:<section className="space-y-3">{items.map(item=><article key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card">
      <button type="button" onClick={()=>setExpandedId(v=>v===item.id?null:item.id)} aria-expanded={expandedId===item.id} className="flex w-full flex-col gap-3 p-4 text-left hover:bg-muted/40 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{item.actor?.name||"Unknown actor"}</span><span className="rounded-full bg-muted px-2 py-0.5 text-xs">{item.actor?.type||"SYSTEM"}</span><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${item.outcome==="SUCCESS"?"bg-emerald-500/10 text-emerald-700":"bg-rose-500/10 text-rose-700"}`}>{item.outcome}</span></div>
        <p className="mt-1 truncate text-sm text-muted-foreground">{item.actor?.email||item.actor?.role||"System activity"} · {item.metadata?.module||item.entityType||"Platform"}</p><p className="mt-2 break-words text-sm">{item.action}{item.metadata?.path?` · ${item.metadata.method||""} ${item.metadata.path}`:""}</p></div>
        <div className="flex shrink-0 flex-wrap gap-4 text-xs text-muted-foreground"><span>{item.metadata?.statusCode?`HTTP ${item.metadata.statusCode}`:item.entityType}</span><span>{item.createdAt?new Date(item.createdAt).toLocaleString():"Time unavailable"}</span><span>{expandedId===item.id?"⌃":"⌄"}</span></div>
      </button>
      {expandedId===item.id&&<div className="space-y-3 border-t border-border p-4"><div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4"><span>Activity: #{item.id}</span><span>Entity: {item.entityType} {item.entityId||""}</span><span>Duration: {item.metadata?.durationMs??"—"} ms</span><span>Request: {item.metadata?.requestId||"—"}</span></div>
        <div className="grid gap-3 lg:grid-cols-2"><section className="rounded-xl border border-border p-3"><h3 className="mb-2 text-xs font-bold uppercase text-muted-foreground">Actor details</h3><pre className="whitespace-pre-wrap break-words text-xs">{JSON.stringify(item.actor,null,2)}</pre></section><section className="rounded-xl border border-border p-3"><h3 className="mb-2 text-xs font-bold uppercase text-muted-foreground">Event metadata</h3><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(item.metadata,null,2)}</pre></section></div></div>}
    </article>)}</section>}
    <div className="flex items-center justify-between text-xs text-muted-foreground"><span>Showing {total?offset+1:0}–{Math.min(offset+items.length,total)} of {total}</span><div className="flex gap-2"><button disabled={loading||offset===0} onClick={()=>setOffset(v=>Math.max(0,v-Number(limit)))} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Previous</button><button disabled={loading||offset+items.length>=total} onClick={()=>setOffset(v=>v+Number(limit))} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Next</button></div></div>
    <p className="text-xs leading-5 text-muted-foreground">The activity list below contains Chat AI records. Aether performance is shown separately using aggregate ability audit events; generated prompts and outputs are not included in performance metrics.</p>
  </AdminPageContainer>;
}
