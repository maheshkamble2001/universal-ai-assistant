import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { AETHER_MANAGEMENTS, AETHER_MANAGEMENT_RELATIONSHIPS, AETHER_RECORD_FLOWS, getAetherManagement } from "../data/aetherManagementData";

export default function AetherManagementDetailPage() {
  const { managementId } = useParams();
  const [searchParams] = useSearchParams();
  const providerId = searchParams.get("providerId");
  const management = getAetherManagement(managementId);
  const [query, setQuery] = useState("");
  const providerModelIds = useMemo(() => {
    if (managementId !== "model" || !providerId) return null;
    return new Set(AETHER_RECORD_FLOWS.flatMap((flow) => flow.edges)
      .filter((edge) => edge.from[0] === "provider" && edge.from[1] === providerId && edge.to[0] === "model")
      .map((edge) => edge.to[1]));
  }, [managementId, providerId]);
  const records = useMemo(() => (management?.records || []).filter((record) =>
    (!providerModelIds || providerModelIds.has(record.id)) &&
    (record.name + record.description + record.category).toLowerCase().includes(query.toLowerCase())
  ), [management, query, providerModelIds]);
  if (!management) return <AdminPageContainer><PageHeader title="Management not found" description="Select a management area from the Aether Management menu." /><Link className="text-sm text-primary underline" to="/admin/aether-management">View all management areas</Link></AdminPageContainer>;
  const getRecordTarget = ([targetManagementId, recordId]) => {
    const targetManagement = getAetherManagement(targetManagementId);
    const targetRecord = targetManagement?.records?.find((item) => item.id === recordId);
    return targetManagement && targetRecord ? { management: targetManagement, record: targetRecord, href: `/admin/aether-management/${targetManagement.id}#record-${recordId}` } : null;
  };
  const getRecordConnections = (recordId) => AETHER_RECORD_FLOWS.flatMap((flow) => [
    ...flow.edges.map((edge) => ({ ...edge, flowTitle: flow.title, branchTitle: "Main path" })),
    ...flow.branches.flatMap((branch) => branch.edges.map((edge) => ({ ...edge, flowTitle: flow.title, branchTitle: branch.condition }))),
  ]).flatMap((edge) => {
    if (edge.from[0] === management.id && edge.from[1] === recordId) {
      const target = getRecordTarget(edge.to);
      return target ? [{ ...target, label: edge.label, direction: "outgoing", flowTitle: edge.flowTitle, branchTitle: edge.branchTitle }] : [];
    }
    if (edge.to[0] === management.id && edge.to[1] === recordId) {
      const target = getRecordTarget(edge.from);
      return target ? [{ ...target, label: edge.label, direction: "incoming", flowTitle: edge.flowTitle, branchTitle: edge.branchTitle }] : [];
    }
    return [];
  });
  const relatedManagements = AETHER_MANAGEMENT_RELATIONSHIPS.flatMap(([from, to, relationship]) => {
    if (from === management.id) {
      const item = AETHER_MANAGEMENTS.find((entry) => entry.id === to);
      return item ? [{ ...item, relationship }] : [];
    }
    if (to === management.id) {
      const item = AETHER_MANAGEMENTS.find((entry) => entry.id === from);
      return item ? [{ ...item, relationship }] : [];
    }
    return [];
  });
  return <AdminPageContainer>
    <PageHeader title={management.title} description={management.description} />
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><Link className="text-primary underline" to="/admin/aether-management">All managements</Link><span>/</span><span>{management.groupTitle}</span><span>/</span><span>{management.title}</span></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Reference records</p><p className="mt-1 text-2xl font-semibold">{management.records.length}</p></div>
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Data source</p><p className="mt-1 text-lg font-semibold">Hard-coded</p></div>
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Backend / database</p><p className="mt-1 text-lg font-semibold">Not connected</p></div>
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Reference status</p><p className="mt-1 text-lg font-semibold">Illustrative</p></div>
    </div>
    <section className="space-y-3 rounded-xl border border-border bg-card p-4"><div><h2 className="text-sm font-semibold">Management data fields</h2><p className="mt-1 text-xs text-muted-foreground">Static reference structure used to describe records in this management.</p></div><div className="flex flex-wrap gap-2">{management.fields.map((field) => <span key={field} className="rounded-full border border-border px-3 py-1.5 text-xs">{field}</span>)}</div></section>
    <section className="space-y-3"><div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end"><div><h2 className="text-base font-semibold">Hard-coded reference records</h2><p className="text-xs text-muted-foreground">Examples are illustrative; they do not prove that a resource is configured or operational.</p>{providerId && management.id === "model" && <p className="mt-2 text-xs text-primary">Filtered by provider: {providerId} · <Link to="/admin/aether-management/model" className="underline">Clear provider filter</Link></p>}</div><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search records…" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" /></div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{records.map((record) => <article id={`record-${record.id}`} key={record.id} className="scroll-mt-24 space-y-3 rounded-xl border border-border bg-card p-4"><div className="flex items-start justify-between gap-2"><div><h3 className="text-sm font-semibold">{record.name}</h3><p className="mt-1 text-[11px] text-muted-foreground">{record.id}</p></div><span className="rounded-full border border-border px-2 py-1 text-[10px]">Example</span></div><p className="text-xs leading-5 text-muted-foreground">{record.description}</p><dl className="grid grid-cols-1 gap-2 text-xs"><div><dt className="font-medium">Inputs</dt><dd className="mt-0.5 text-muted-foreground">{record.inputs.join(", ")}</dd></div><div><dt className="font-medium">Expected outputs</dt><dd className="mt-0.5 text-muted-foreground">{record.outputs.join(", ")}</dd></div><div><dt className="font-medium">Related resources</dt><dd className="mt-0.5 text-muted-foreground">{record.related}</dd></div><div><dt className="font-medium">Files / setup</dt><dd className="mt-0.5 text-muted-foreground">{record.files}</dd></div></dl><p className="border-t border-border pt-2 text-[10px] text-muted-foreground">{record.status}</p>{getRecordConnections(record.id).length > 0 && <div className="space-y-2 border-t border-border pt-3"><p className="text-xs font-semibold">Navigate connected data</p><div className="flex flex-wrap gap-2">{getRecordConnections(record.id).map((connection, index) => <Link key={index} to={management.id === "provider" && connection.management.id === "model" && connection.direction === "outgoing" ? connection.href.replace("#", `?providerId=${encodeURIComponent(record.id)}#`) : connection.href} className="inline-flex max-w-full items-center gap-1 rounded-lg border border-primary/30 px-2.5 py-1.5 text-xs text-primary hover:bg-primary/5"><span>{connection.direction === "incoming" ? "←" : "→"}</span><span className="truncate">{connection.record.name}</span><span className="text-[10px] text-muted-foreground">({connection.record.id})</span></Link>)}</div><p className="text-[10px] text-muted-foreground">Relationship: {getRecordConnections(record.id).map((connection) => connection.label).join(" · ")}</p></div>}</article>)}</div>
      {!records.length && <p className="rounded-xl border border-border p-5 text-center text-sm text-muted-foreground">No matching records.</p>}
    </section>
    <section className="space-y-3">
      <div><h2 className="text-sm font-semibold">Interrelated managements</h2><p className="mt-1 text-xs text-muted-foreground">These management areas are connected by their role in Aether's architecture. Open any item to follow the relationship.</p></div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{relatedManagements.map((item) => <Link key={item.id} to={`/admin/aether-management/${item.id}`} className="rounded-lg border border-border bg-card p-3 transition-colors hover:bg-muted/40"><span className="text-sm font-medium">{item.title}</span><p className="mt-1 text-xs text-muted-foreground">{item.relationship}</p><p className="mt-2 text-[10px] text-primary">{item.groupTitle}</p></Link>)}</div>
      {!relatedManagements.length && <p className="rounded-lg border border-border p-3 text-xs text-muted-foreground">No linked managements defined yet.</p>}
    </section>

    <section id="record-flow" className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div>
        <h2 className="text-sm font-semibold">Data-driven record flow</h2>
        <p className="mt-1 text-xs text-muted-foreground">The flow is assembled from explicit record-to-record references in the hard-coded catalogue. Select any record to open its management and jump to that record. This is an illustrative reference path, not a live execution trace.</p>
      </div>
      {AETHER_RECORD_FLOWS.map((flow) => <div key={flow.id} className="space-y-3">
        <div><h3 className="text-sm font-medium">{flow.title}</h3><p className="text-xs text-muted-foreground">{flow.description}</p></div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Main path</p>
          {flow.edges.map((edge, index) => {
            const from = getRecordTarget(edge.from);
            const to = getRecordTarget(edge.to);
            if (!from || !to) return null;
            return <div key={`${flow.id}-edge-${index}`} className="flex flex-col gap-1 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:gap-3">
              <Link to={from.href} className="min-w-0 flex-1 text-sm font-medium text-primary hover:underline">{from.record.name}<span className="ml-1 text-[10px] text-muted-foreground">({from.record.id})</span></Link>
              <span className="text-[11px] text-muted-foreground sm:text-center">{edge.label} →</span>
              <Link to={to.href} className="min-w-0 flex-1 text-sm font-medium text-primary hover:underline">{to.record.name}<span className="ml-1 text-[10px] text-muted-foreground">({to.record.id})</span></Link>
            </div>;
          })}
        </div>
        {flow.branches.map((branch) => <div key={branch.id} className="space-y-2 rounded-lg border border-dashed border-amber-500/50 bg-amber-500/5 p-3">
          <div><p className="text-xs font-semibold">Conditional branch: {branch.id === "missing-resource" ? "Missing resource" : branch.id}</p><p className="text-xs text-muted-foreground">{branch.condition}</p></div>
          {branch.edges.map((edge, index) => {
            const from = getRecordTarget(edge.from);
            const to = getRecordTarget(edge.to);
            if (!from || !to) return null;
            return <div key={`${branch.id}-edge-${index}`} className="flex flex-col gap-1 rounded-md border border-border bg-card p-2 sm:flex-row sm:items-center sm:gap-3">
              <Link to={from.href} className="min-w-0 flex-1 text-xs font-medium text-primary hover:underline">{from.record.name} <span className="text-[10px] text-muted-foreground">({from.record.id})</span></Link>
              <span className="text-[10px] text-muted-foreground">{edge.label} →</span>
              <Link to={to.href} className="min-w-0 flex-1 text-xs font-medium text-primary hover:underline">{to.record.name} <span className="text-[10px] text-muted-foreground">({to.record.id})</span></Link>
            </div>;
          })}
        </div>)}
      </div>)}
    </section>
    <section className="space-y-2"><h2 className="text-sm font-semibold">Other managements in this group</h2><div className="flex flex-wrap gap-2">{AETHER_MANAGEMENTS.filter((item) => item.groupId === management.groupId && item.id !== management.id).map((item) => <Link key={item.id} to={`/admin/aether-management/${item.id}`} className="rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted">{item.title}</Link>)}</div></section>
    <p className="text-xs text-muted-foreground">This page is frontend-only. No API, database, provider execution, credential check or live verification is performed by this static catalogue.</p>
  </AdminPageContainer>;
}
