import { useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import PageSection from "../../../components/common/PageSection";
import MetricCard from "../../../components/common/MetricCard";
import AdminModal from "../../../components/common/AdminModal";
import AdminDrawer from "../../../components/common/AdminDrawer";
import StatusBadge from "../../../components/common/StatusBadge";
import EmptyState from "../../../components/common/EmptyState";

const samples = [
  { label: "Active", status: "active" },
  { label: "Pending", status: "pending" },
  { label: "Disabled", status: "inactive" },
];

export default function AdminDesignSystemPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selected, setSelected] = useState("Active");

  return (
    <AdminPageContainer>
      <PageHeader title="Admin Design System" description="Reference page for reusable admin layouts, cards, tables, status badges, dialogs and drawers." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Registered pages" value="18+" hint="Current frontend routes and catalogues" icon="▦" />
        <MetricCard label="Management groups" value="16" hint="Organized navigation groups" icon="⌘" tone="info" />
        <MetricCard label="Reusable overlays" value="2" hint="Modal and contextual drawer" icon="▣" tone="success" />
        <MetricCard label="Design baseline" value="Active" hint="Shared UI reference" icon="✓" tone="success" />
      </div>

      <PageSection title="Page section and action layout" description="Use focused sections to separate page responsibilities. Keep only relevant sections on each page." actions={<button type="button" onClick={() => setModalOpen(true)} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white">Open sample modal</button>}>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-border p-4"><p className="text-sm font-semibold">Primary content area</p><p className="mt-1 text-sm text-muted-foreground">Tables, focused settings or a single workflow.</p></div>
          <div className="rounded-xl border border-border p-4"><p className="text-sm font-semibold">Secondary content area</p><p className="mt-1 text-sm text-muted-foreground">Only related context; move unrelated work to another page.</p></div>
        </div>
      </PageSection>

      <PageSection title="Status and interaction patterns" description="Status must be readable without relying on color alone.">
        <div className="flex flex-wrap items-center gap-3">
          {samples.map((sample) => <div key={sample.status} className="flex items-center gap-2"><span className="text-sm text-muted-foreground">{sample.label}</span><StatusBadge status={sample.status} /></div>)}
          <button type="button" onClick={() => setDrawerOpen(true)} className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted">Open sample drawer</button>
        </div>
      </PageSection>

      <PageSection title="Empty state example" description="Every data-driven page needs a useful empty state.">
        <EmptyState title="No sample records" description="When records are not available, explain what belongs here and offer a relevant next action when appropriate." />
      </PageSection>

      <AdminModal open={modalOpen} title="Sample focused action" description="Use a modal for a short create/edit action or confirmation, not for a full management workflow." onClose={() => setModalOpen(false)} footer={<button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold text-white">Close</button>}>
        <p className="text-sm text-muted-foreground">This is the standard modal content area. Forms should have labelled fields, inline validation, saving state and clear cancel/save actions.</p>
      </AdminModal>

      <AdminDrawer open={drawerOpen} title="Sample record details" description="Use a drawer for quick contextual details while preserving the current list." onClose={() => setDrawerOpen(false)} footer={<button type="button" onClick={() => setDrawerOpen(false)} className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold text-white">Close</button>}>
        <div className="space-y-4">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Example record</p><p className="mt-1 text-lg font-semibold text-foreground">{selected}</p></div>
          <label className="block text-sm font-medium text-foreground">Preview status<select value={selected} onChange={(event) => setSelected(event.target.value)} className="mt-1 w-full rounded-lg border border-border px-3 py-2"><option>Active</option><option>Pending</option><option>Disabled</option></select></label>
        </div>
      </AdminDrawer>
    </AdminPageContainer>
  );
}
