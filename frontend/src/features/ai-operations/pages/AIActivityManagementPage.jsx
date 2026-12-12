import { useCallback, useEffect, useState } from "react";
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
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const query=new URLSearchParams({limit,offset:String(offset)});
      if(search.trim())query.set("search",search.trim());if(actorType)query.set("actorType",actorType);if(outcome)query.set("outcome",outcome);
      const result=await apiRequest(`/admin/activity-management?${query.toString()}`);
      if(!result?.success||!result.data)throw new Error(result?.message||"Unable to load activity records.");
      setItems(Array.isArray(result.data.items)?result.data.items:[]);setTotal(Number(result.data.total)||0);
    }catch(err){setError(err.message||"Unable to load activity records.");}finally{setLoading(false);}
  },[limit,offset,search,actorType,outcome]);
  useEffect(()=>{load();},[load]);
  const userCount=new Set(items.filter(x=>x.actor?.type==="USER").map(x=>x.actor.id)).size;
  const failedCount=items.filter(x=>x.outcome!=="SUCCESS").length;
  return <AdminPageContainer>
    <PageHeader title="Universal Activity Management" description="Central activity history for user, AI, anonymous and system actions across the platform." actions={<button type="button" onClick={load} disabled={loading} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50">Refresh</button>}/>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Records in page" value={items.length}/><Metric label="Matching records" value={total}/><Metric label="Users represented" value={userCount}/><Metric label="Failed actions in page" value={failedCount}/></div>
    <section className="rounded-2xl border border-border bg-card p-4"><div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_170px_170px_130px_auto] md:items-end">
      <label className="text-xs font-semibold text-muted-foreground">Search actor, action or endpoint<input value={search} onChange={e=>{setSearch(e.target.value);setOffset(0);}} onKeyDown={e=>{if(e.key==="Enter")load();}} placeholder="Search activity..." className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"/></label>
      <label className="text-xs font-semibold text-muted-foreground">Actor<select value={actorType} onChange={e=>{setActorType(e.target.value);setOffset(0);}} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="">All actors</option><option value="USER">User</option><option value="AI">AI</option><option value="SYSTEM">System</option><option value="ANONYMOUS">Anonymous</option></select></label>
      <label className="text-xs font-semibold text-muted-foreground">Outcome<select value={outcome} onChange={e=>{setOutcome(e.target.value);setOffset(0);}} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="">All outcomes</option><option value="SUCCESS">Success</option><option value="FAILURE">Failure</option></select></label>
      <label className="text-xs font-semibold text-muted-foreground">Page size<select value={limit} onChange={e=>{setLimit(e.target.value);setOffset(0);}} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="25">25</option><option value="50">50</option><option value="100">100</option></select></label>
      <button type="button" onClick={load} disabled={loading} className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Apply</button>
    </div></section>
    {error&&<ErrorState message={error} onRetry={load}/>}
    {loading?<LoadingState message="Loading universal activity records..."/>:items.length===0?<section className="rounded-2xl border border-border bg-card p-10 text-center"><h2 className="font-semibold">No activity records found</h2><p className="mt-1 text-sm text-muted-foreground">API activity will appear here after it is recorded.</p></section>:<section className="space-y-3">{items.map(item=><article key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card">
      <button type="button" onClick={()=>setExpandedId(v=>v===item.id?null:item.id)} aria-expanded={expandedId===item.id} className="flex w-full flex-col gap-3 p-4 text-left hover:bg-muted/40 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{item.actor?.name||"Unknown actor"}</span><span className="rounded-full bg-muted px-2 py-0.5 text-xs">{item.actor?.type||"SYSTEM"}</span><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${item.outcome==="SUCCESS"?"bg-emerald-500/10 text-emerald-700":"bg-rose-500/10 text-rose-700"}`}>{item.outcome}</span></div>
        <p className="mt-1 truncate text-sm text-muted-foreground">{item.actor?.email||item.actor?.role||"System activity"} · {item.metadata?.module||item.entityType||"Platform"}</p><p className="mt-2 break-words text-sm">{item.action}{item.metadata?.path?` · ${item.metadata.method||""} ${item.metadata.path}`:""}</p></div>
        <div className="flex shrink-0 flex-wrap gap-4 text-xs text-muted-foreground"><span>{item.metadata?.statusCode?`HTTP ${item.metadata.statusCode}`:item.entityType}</span><span>{item.createdAt?new Date(item.createdAt).toLocaleString():"Time unavailable"}</span><span>{expandedId===item.id?"⌃":"⌄"}</span></div>
      </button>
      {expandedId===item.id&&<div className="space-y-3 border-t border-border p-4"><div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4"><span>Activity: #{item.id}</span><span>Entity: {item.entityType} {item.entityId||""}</span><span>Duration: {item.metadata?.durationMs??"—"} ms</span><span>Request: {item.metadata?.requestId||"—"}</span></div>
        <div className="grid gap-3 lg:grid-cols-2"><section className="rounded-xl border border-border p-3"><h3 className="mb-2 text-xs font-bold uppercase text-muted-foreground">Actor details</h3><pre className="whitespace-pre-wrap break-words text-xs">{JSON.stringify(item.actor,null,2)}</pre></section><section className="rounded-xl border border-border p-3"><h3 className="mb-2 text-xs font-bold uppercase text-muted-foreground">Event metadata</h3><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(item.metadata,null,2)}</pre></section></div></div>}
    </article>)}</section>}
    <div className="flex items-center justify-between text-xs text-muted-foreground"><span>Showing {total?offset+1:0}–{Math.min(offset+items.length,total)} of {total}</span><div className="flex gap-2"><button disabled={loading||offset===0} onClick={()=>setOffset(v=>Math.max(0,v-Number(limit)))} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Previous</button><button disabled={loading||offset+items.length>=total} onClick={()=>setOffset(v=>v+Number(limit))} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Next</button></div></div>
    <p className="text-xs leading-5 text-muted-foreground">API activity records actor, route, status, timing and safe request-shape metadata. Semantic AI prompts/responses, tool executions and module-specific business events still need explicit instrumentation; this feed does not claim complete coverage yet.</p>
  </AdminPageContainer>;
}
