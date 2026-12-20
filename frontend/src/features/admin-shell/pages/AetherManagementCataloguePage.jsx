import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { AETHER_MANAGEMENT_GROUPS, AETHER_MANAGEMENTS, AETHER_RECORD_FLOWS } from "../data/aetherManagementData";

export default function AetherManagementCataloguePage() {
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState("all");
  const groups = useMemo(() => AETHER_MANAGEMENT_GROUPS.map((group) => ({
    ...group,
    items: AETHER_MANAGEMENTS.filter((item) => item.groupId === group.id && (activeGroup === "all" || activeGroup === group.id) && (item.title + item.description + item.examples.join(" ")).toLowerCase().includes(query.toLowerCase())),
  })).filter((group) => group.items.length), [query, activeGroup]);
  return <AdminPageContainer>
    <PageHeader title="Aether Management" description="Each management opens on its own page with hard-coded reference records, data fields and related examples." />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Separate management pages</p><p className="mt-1 text-2xl font-semibold">{AETHER_MANAGEMENTS.length}</p></div>
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Groups</p><p className="mt-1 text-2xl font-semibold">{AETHER_MANAGEMENT_GROUPS.length}</p></div>
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Data source</p><p className="mt-1 text-lg font-semibold">Hard-coded</p></div>
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Backend / database</p><p className="mt-1 text-lg font-semibold">Not connected</p></div>
    </div>
    <div className="flex flex-col gap-2 sm:flex-row">
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search managements or examples…" className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
      <select value={activeGroup} onChange={(event) => setActiveGroup(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm"><option value="all">All groups</option>{AETHER_MANAGEMENT_GROUPS.map((group) => <option key={group.id} value={group.id}>{group.title}</option>)}</select>
    </div>
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div><h2 className="text-sm font-semibold">Aether interconnected flows</h2><p className="mt-1 text-xs text-muted-foreground">Open a record-level flow to follow linked provider, model, capability, utility, task, execution and output records, including conditional resource branches.</p></div>
      <div className="grid gap-3 md:grid-cols-2">{AETHER_RECORD_FLOWS.map((flow) => <Link key={flow.id} to="/admin/aether-management/model#record-flow" className="rounded-lg border border-border p-3 transition-colors hover:bg-muted/40"><h3 className="text-sm font-medium">{flow.title}</h3><p className="mt-1 text-xs text-muted-foreground">{flow.description}</p><p className="mt-2 text-xs text-primary">Open record flow →</p></Link>)}</div>
    </section>
    <div className="space-y-5">{groups.map((group) => <section key={group.id} className="space-y-3"><div><h2 className="text-base font-semibold">{group.title}</h2><p className="mt-1 text-sm text-muted-foreground">Open a management to view its own hard-coded records and reference fields.</p></div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{group.items.map((item) => <Link key={item.id} to={`/admin/aether-management/${item.id}`} className="rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/40"><div className="flex items-start justify-between gap-2"><h3 className="text-sm font-semibold">{item.title}</h3><span className="text-xs text-primary">Open →</span></div><p className="mt-2 text-xs leading-5 text-muted-foreground">{item.description}</p><p className="mt-3 text-[11px] text-muted-foreground">Examples: {item.examples.join(" · ")}</p><p className="mt-3 text-[10px] text-muted-foreground">{item.records.length} hard-coded reference records</p></Link>)}</div></section>)}{!groups.length && <p className="rounded-xl border border-border p-6 text-center text-sm text-muted-foreground">No matching managements.</p>}</div>
    <p className="text-xs text-muted-foreground">All records are static frontend examples. They do not represent live provider setup, verified capabilities, actual execution history or persisted database records.</p>
  </AdminPageContainer>;
}
