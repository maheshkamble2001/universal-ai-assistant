import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { AETHER_MANAGEMENTS, AETHER_MANAGEMENT_RELATIONSHIPS, getAetherManagement } from "../data/aetherManagementData";

export default function AetherManagementDetailPage() {
  const { managementId } = useParams();
  const management = getAetherManagement(managementId);
  const [query, setQuery] = useState("");
  const records = useMemo(() => (management?.records || []).filter((record) => (record.name + record.description + record.category).toLowerCase().includes(query.toLowerCase())), [management, query]);
  if (!management) return <AdminPageContainer><PageHeader title="Management not found" description="Select a management area from the Aether Management menu." /><Link className="text-sm text-primary underline" to="/admin/aether-management">View all management areas</Link></AdminPageContainer>;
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
    <section className="space-y-3"><div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end"><div><h2 className="text-base font-semibold">Hard-coded reference records</h2><p className="text-xs text-muted-foreground">Examples are illustrative; they do not prove that a resource is configured or operational.</p></div><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search records…" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" /></div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{records.map((record) => <article key={record.id} className="space-y-3 rounded-xl border border-border bg-card p-4"><div className="flex items-start justify-between gap-2"><div><h3 className="text-sm font-semibold">{record.name}</h3><p className="mt-1 text-[11px] text-muted-foreground">{record.id}</p></div><span className="rounded-full border border-border px-2 py-1 text-[10px]">Example</span></div><p className="text-xs leading-5 text-muted-foreground">{record.description}</p><dl className="grid grid-cols-1 gap-2 text-xs"><div><dt className="font-medium">Inputs</dt><dd className="mt-0.5 text-muted-foreground">{record.inputs.join(", ")}</dd></div><div><dt className="font-medium">Expected outputs</dt><dd className="mt-0.5 text-muted-foreground">{record.outputs.join(", ")}</dd></div><div><dt className="font-medium">Related resources</dt><dd className="mt-0.5 text-muted-foreground">{record.related}</dd></div><div><dt className="font-medium">Files / setup</dt><dd className="mt-0.5 text-muted-foreground">{record.files}</dd></div></dl><p className="border-t border-border pt-2 text-[10px] text-muted-foreground">{record.status}</p></article>)}</div>
      {!records.length && <p className="rounded-xl border border-border p-5 text-center text-sm text-muted-foreground">No matching records.</p>}
    </section>
    <section className="space-y-3">
      <div><h2 className="text-sm font-semibold">Interrelated managements</h2><p className="mt-1 text-xs text-muted-foreground">These management areas are connected by their role in Aether's architecture. Open any item to follow the relationship.</p></div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{relatedManagements.map((item) => <Link key={item.id} to={`/admin/aether-management/${item.id}`} className="rounded-lg border border-border bg-card p-3 transition-colors hover:bg-muted/40"><span className="text-sm font-medium">{item.title}</span><p className="mt-1 text-xs text-muted-foreground">{item.relationship}</p><p className="mt-2 text-[10px] text-primary">{item.groupTitle}</p></Link>)}</div>
      {!relatedManagements.length && <p className="rounded-lg border border-border p-3 text-xs text-muted-foreground">No linked managements defined yet.</p>}
    </section>
    <section className="space-y-2"><h2 className="text-sm font-semibold">Other managements in this group</h2><div className="flex flex-wrap gap-2">{AETHER_MANAGEMENTS.filter((item) => item.groupId === management.groupId && item.id !== management.id).map((item) => <Link key={item.id} to={`/admin/aether-management/${item.id}`} className="rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted">{item.title}</Link>)}</div></section>
    <p className="text-xs text-muted-foreground">This page is frontend-only. No API, database, provider execution, credential check or live verification is performed by this static catalogue.</p>
  </AdminPageContainer>;
}
