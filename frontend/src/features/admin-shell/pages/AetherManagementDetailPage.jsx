import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { AETHER_MANAGEMENTS, AETHER_MANAGEMENT_RELATIONSHIPS, AETHER_RECORD_FLOWS, getAetherManagement } from "../data/aetherManagementData";

export default function AetherManagementDetailPage() {
  const { managementId } = useParams();
  const [searchParams] = useSearchParams();
  const providerId = searchParams.get("providerId");
  const modelId = searchParams.get("modelId");
  const taskModelName = searchParams.get("modelName");
  const management = getAetherManagement(managementId);
  const [query, setQuery] = useState("");
  const modelCapabilityIds = useMemo(() => {
    if (managementId !== "capability" || !modelId) return null;
    return new Set(AETHER_RECORD_FLOWS.flatMap((flow) => flow.edges)
      .filter((edge) => edge.from[0] === "model" && edge.from[1] === modelId && edge.to[0] === "capability")
      .map((edge) => edge.to[1]));
  }, [managementId, modelId]);
  const providerModelIds = useMemo(() => {
    if (managementId !== "model" || !providerId) return null;
    return new Set(AETHER_RECORD_FLOWS.flatMap((flow) => flow.edges)
      .filter((edge) => edge.from[0] === "provider" && edge.from[1] === providerId && edge.to[0] === "model")
      .map((edge) => edge.to[1]));
  }, [managementId, providerId]);
  const records = useMemo(() => (management?.records || []).filter((record) =>
    (!providerModelIds || providerModelIds.has(record.id)) &&
    (!modelCapabilityIds || modelCapabilityIds.has(record.id)) &&
    (managementId !== "tasks" || !providerId || record.modelRefs?.some((item) => item.providerId === providerId)) &&
    (managementId !== "tasks" || !taskModelName || record.models?.includes(taskModelName)) &&
    (record.name + record.description + record.category + record.uses + record.promptTemplate + record.related + record.files + record.status + (record.models || []).join(" ") + (record.providers || []).join(" ")).toLowerCase().includes(query.toLowerCase())
  ), [management, managementId, query, providerId, taskModelName, providerModelIds, modelCapabilityIds]);

  if (!management) return <AdminPageContainer><PageHeader title="Management not found" description="Select a management area from the Aether Management menu." /><Link className="text-sm text-primary underline" to="/admin/aether-management">View all management areas</Link></AdminPageContainer>;

  const getRecordTarget = ([targetManagementId, recordId]) => {
    const targetManagement = getAetherManagement(targetManagementId);
    const targetRecord = targetManagement?.records?.find((item) => item.id === recordId);
    return targetManagement && targetRecord ? { management: targetManagement, record: targetRecord, href: `/admin/aether-management/${targetManagement.id}#record-${recordId}` } : null;
  };
  const getRecordConnections = (recordId) => AETHER_RECORD_FLOWS.flatMap((flow) => [
    ...(Array.isArray(flow.edges) ? flow.edges : []),
    ...(Array.isArray(flow.branches) ? flow.branches.flatMap((branch) => Array.isArray(branch.edges) ? branch.edges : []) : []),
  ]).filter((edge) => Array.isArray(edge?.from) && edge.from.length >= 2 && Array.isArray(edge?.to) && edge.to.length >= 2)
    .flatMap((edge) => {
    if (edge.from[0] === management.id && edge.from[1] === recordId) {
      const target = getRecordTarget(edge.to);
      return target ? [{ ...target, label: edge.label, direction: "outgoing" }] : [];
    }
    if (edge.to[0] === management.id && edge.to[1] === recordId) {
      const target = getRecordTarget(edge.from);
      return target ? [{ ...target, label: edge.label, direction: "incoming" }] : [];
    }
    return [];
  });
  const relatedManagements = AETHER_MANAGEMENT_RELATIONSHIPS.flatMap(([from, to, relationship]) => {
    const targetId = from === management.id ? to : to === management.id ? from : null;
    const item = AETHER_MANAGEMENTS.find((entry) => entry.id === targetId);
    return item ? [{ ...item, relationship }] : [];
  });

  return <AdminPageContainer>
    <div className="space-y-2">
      <PageHeader title={management.title} description={management.description} />
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Link className="text-primary hover:underline" to="/admin/aether-management">Aether Management</Link>
        <span>/</span><span>{management.groupTitle}</span>
      </div>
      <p className="text-xs text-muted-foreground">{management.records.length} reference records <span className="mx-1">·</span> Hard-coded catalogue <span className="mx-1">·</span> Not connected to live provider execution</p>
    </div>

    <section className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">Records</h2>
          <p className="text-xs text-muted-foreground">Select a record to view its setup, inputs, outputs and connected data.</p>
        </div>
        <input aria-label="Search records" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search records…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm sm:max-w-xs" />
      </div>
      {modelId && management.id === "capability" && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs">
        <span>Model filter: <strong>{modelId}</strong></span>
        <Link to="/admin/aether-management/capability" className="text-primary underline">Clear filter</Link>
      </div>}
      {providerId && management.id === "model" && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs">
        <span>Provider filter: <strong>{providerId}</strong></span>
        <Link to="/admin/aether-management/model" className="text-primary underline">Clear filter</Link>
      </div>}
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {records.map((record) => {
          const connections = getRecordConnections(record.id);
          return <article id={`record-${record.id}`} key={record.id} className="scroll-mt-24 p-3 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold">{record.name}</h3>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{record.id}</p>
              </div>
              <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-[10px] text-muted-foreground">Reference</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{record.description}</p>
            {(management.id === "model" || management.id === "provider") && <div className="mt-3 flex flex-wrap items-center gap-2">
              {management.id === "model" && <Link to={`/admin/aether-management/capability?modelId=${encodeURIComponent(record.id)}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-primary hover:bg-muted">
                View related capabilities <span aria-hidden="true">→</span>
              </Link>}
              {management.id === "model" && AETHER_MANAGEMENTS.find((item) => item.id === "tasks")?.records.some((task) => task.models?.includes(record.name)) && <Link to={`/admin/aether-management/tasks?modelName=${encodeURIComponent(record.name)}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-primary hover:bg-muted">
                View integrated tasks <span aria-hidden="true">→</span>
              </Link>}
              {management.id === "provider" && ({ "PROVIDER-001": "anthropic", "PROVIDER-002": "google-gemini", "PROVIDER-003": "groq" })[record.id] && <Link to={`/admin/aether-management/tasks?providerId=${({ "PROVIDER-001": "anthropic", "PROVIDER-002": "google-gemini", "PROVIDER-003": "groq" })[record.id]}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-primary hover:bg-muted">
                View integrated tasks <span aria-hidden="true">→</span>
              </Link>}
            </div>}
            {connections.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2">
              {connections.map((connection, index) => <Link key={index} to={management.id === "provider" && connection.management.id === "model" && connection.direction === "outgoing" ? connection.href.replace("#", `?providerId=${encodeURIComponent(record.id)}#`) : connection.href} className="inline-flex max-w-full items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-primary hover:bg-muted">
                <span>{connection.direction === "incoming" ? "←" : "→"}</span><span className="truncate">{connection.record.name}</span>
              </Link>)}
            </div>}
            <details className="group mt-3">
              <summary className="flex cursor-pointer list-none items-center gap-2 border-t border-border pt-3 text-xs font-medium text-primary">
                <span className="group-open:hidden">View details</span><span className="hidden group-open:inline">Hide details</span>
                <span className="text-muted-foreground">· Inputs, outputs, setup & status</span>
              </summary>
              <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                <div><dt className="font-semibold">Inputs</dt><dd className="mt-1 text-muted-foreground">{record.inputs.join(", ")}</dd></div>
                <div><dt className="font-semibold">Expected outputs</dt><dd className="mt-1 text-muted-foreground">{record.outputs.join(", ")}</dd></div>
                {management.id === "prompts" && record.promptTemplate && <div className="sm:col-span-2"><dt className="font-semibold">Prompt template / instruction</dt><dd className="mt-1 whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-muted-foreground">{record.promptTemplate}</dd></div>}
                {(management.id === "utilities" || management.id === "functionality" || management.id === "tools" || management.id === "prompts" || management.id === "processing" || management.id === "compatibility" || management.id === "tasks") && record.uses && <div className="sm:col-span-2"><dt className="font-semibold">Uses</dt><dd className="mt-1 text-muted-foreground">{record.uses}</dd></div>}
                {(management.id === "utilities" || management.id === "functionality" || management.id === "tools" || management.id === "prompts" || management.id === "processing" || management.id === "compatibility" || management.id === "tasks") && <div className="sm:col-span-2"><dt className="font-semibold">Provider / Models</dt><dd className="mt-1 break-words text-muted-foreground">{record.providers?.join(", ") || record.provider || "Not provider-specific"}: {record.models?.join(", ") || "Uses injected application services"}</dd></div>}
                <div><dt className="font-semibold">Related resources</dt><dd className="mt-1 break-words text-muted-foreground">{record.related}</dd></div>
                {(management.id === "utilities" || management.id === "functionality" || management.id === "tools" || management.id === "prompts" || management.id === "processing" || management.id === "compatibility" || management.id === "tasks") ? <>
                  <div><dt className="font-semibold">Implementation files</dt><dd className="mt-1 break-all text-muted-foreground">{record.implementationFiles?.join(" · ") || "—"}</dd></div>
                  <div><dt className="font-semibold">{management.id === "utilities" ? "Provider setup files" : "Setup / dependency files"}</dt><dd className="mt-1 break-all text-muted-foreground">{record.setupFiles?.join(" · ") || record.setupNotes || "No separate setup file identified."}</dd></div>
                  <div><dt className="font-semibold">Test files</dt><dd className="mt-1 break-all text-muted-foreground">{record.testFiles?.join(" · ") || "No dedicated test file listed"}</dd></div>
                  <div><dt className="font-semibold">Documentation</dt><dd className="mt-1 break-all text-muted-foreground">{record.documentationFiles?.join(" · ") || "—"}</dd></div>
                </> : <div><dt className="font-semibold">Files / setup</dt><dd className="mt-1 break-words text-muted-foreground">{record.files}</dd></div>}
                <div className="sm:col-span-2"><dt className="font-semibold">Integration / verification status</dt><dd className="mt-1 text-muted-foreground">{record.status}</dd></div>
              </dl>
            </details>
          </article>;
        })}
        {!records.length && <p className="p-6 text-center text-sm text-muted-foreground">{modelId && management.id === "capability" ? "No capability relationship is mapped for this model yet." : "No matching records."}</p>}
      </div>
    </section>

    {relatedManagements.length > 0 && <details className="rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">Related managements <span className="font-normal text-muted-foreground">({relatedManagements.length})</span></summary>
      <div className="mt-3 flex flex-wrap gap-2">
        {relatedManagements.map((item) => <Link key={item.id} to={`/admin/aether-management/${item.id}`} className="rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted">
          {item.title}<span className="ml-1 text-muted-foreground">· {item.relationship}</span>
        </Link>)}
      </div>
    </details>}

    {(management.id === "provider" || management.id === "model") && <details id="record-flow" className="rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">Connected data flow <span className="font-normal text-muted-foreground">· Reference only</span></summary>
      <p className="mt-2 text-xs text-muted-foreground">Illustrative record relationships, not a live execution trace.</p>
      <div className="mt-3 space-y-4">
        {AETHER_RECORD_FLOWS.map((flow) => <div key={flow.id} className="space-y-2">
          <h3 className="text-xs font-semibold">{flow.title}</h3>
          {(flow.edges || []).filter((edge) => Array.isArray(edge?.from) && Array.isArray(edge?.to)).map((edge, index) => {
            const from = getRecordTarget(edge.from);
            const to = getRecordTarget(edge.to);
            if (!from || !to) return null;
            return <div key={index} className="flex flex-wrap items-center gap-2 text-xs">
              <Link className="text-primary hover:underline" to={from.href}>{from.record.name}</Link>
              <span className="text-muted-foreground">→ {edge.label} →</span>
              <Link className="text-primary hover:underline" to={to.href}>{to.record.name}</Link>
            </div>;
          })}
          {flow.branches.map((branch) => <div key={branch.id} className="ml-3 space-y-2 border-l-2 border-border pl-3">
            <p className="text-xs font-medium">{branch.condition}</p>
            {(branch.edges || []).filter((edge) => Array.isArray(edge?.from) && Array.isArray(edge?.to)).map((edge, index) => {
              const from = getRecordTarget(edge.from);
              const to = getRecordTarget(edge.to);
              if (!from || !to) return null;
              return <div key={index} className="flex flex-wrap items-center gap-2 text-xs">
                <Link className="text-primary hover:underline" to={from.href}>{from.record.name}</Link>
                <span className="text-muted-foreground">→ {edge.label} →</span>
                <Link className="text-primary hover:underline" to={to.href}>{to.record.name}</Link>
              </div>;
            })}
          </div>)}
        </div>)}
      </div>
    </details>}

    <section className="space-y-2">
      <h2 className="text-sm font-semibold">Other managements in this group</h2>
      <div className="flex flex-wrap gap-2">
        {AETHER_MANAGEMENTS.filter((item) => item.groupId === management.groupId && item.id !== management.id).map((item) => <Link key={item.id} to={`/admin/aether-management/${item.id}`} className="rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted">{item.title}</Link>)}
      </div>
    </section>
    <p className="text-xs text-muted-foreground">Static reference catalogue only. Live API, database, credentials and provider execution are not checked on this page.</p>
  </AdminPageContainer>;
}
