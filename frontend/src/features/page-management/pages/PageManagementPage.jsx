import { useMemo, useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { adminNavigation } from "../../../config/adminNavigation";

export default function PageManagementPage() {
  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState("ALL");

  const pages = useMemo(() => adminNavigation.flatMap((section) => {
    const entries = section.path
      ? [{ ...section, sectionLabel: "Overview", pageStatus: "REGISTERED" }]
      : (section.children || []).map((page) => ({
          ...page,
          sectionLabel: section.label,
          pageStatus: page.path ? "REGISTERED" : "PLANNED",
        }));
    return entries;
  }), []);

  const sections = useMemo(() => [...new Set(pages.map((page) => page.sectionLabel))], [pages]);
  const filteredPages = pages.filter((page) => {
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch = !query || [page.label, page.pageTitle, page.path, page.sectionLabel]
      .some((value) => String(value || "").toLocaleLowerCase().includes(query));
    const matchesSection = sectionFilter === "ALL" || page.sectionLabel === sectionFilter;
    return matchesSearch && matchesSection;
  });

  return (
    <AdminPageContainer>
      <PageHeader
        title="Page Management"
        description="Review registered Admin Panel pages, their navigation groups and routes. This catalogue is the current source of truth for the sidebar."
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm"><p className="text-xs font-medium text-muted-foreground">Total page entries</p><p className="mt-1 text-2xl font-semibold text-foreground">{pages.length}</p></div>
        <div className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm"><p className="text-xs font-medium text-muted-foreground">Navigation groups</p><p className="mt-1 text-2xl font-semibold text-foreground">{adminNavigation.filter((section) => section.children?.length).length}</p></div>
        <div className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm"><p className="text-xs font-medium text-muted-foreground">Registered pages</p><p className="mt-1 text-2xl font-semibold text-foreground">{pages.filter((page) => page.pageStatus === "REGISTERED").length}</p></div>
        <div className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm"><p className="text-xs font-medium text-muted-foreground">Planned pages</p><p className="mt-1 text-2xl font-semibold text-foreground">{pages.filter((page) => page.pageStatus === "PLANNED").length}</p></div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-semibold text-foreground">Page catalogue</h2><p className="mt-1 text-xs text-muted-foreground">Each entry opens its own page; groups only organize navigation.</p></div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search page or route" aria-label="Search pages" className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
            <select value={sectionFilter} onChange={(event) => setSectionFilter(event.target.value)} aria-label="Filter by management group" className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">
              <option value="ALL">All management groups</option>
              {sections.map((section) => <option key={section} value={section}>{section}</option>)}
            </select>
          </div>
        </div>
        {filteredPages.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No pages match your filters.</p>
        ) : (
          <div className="divide-y divide-border/70">
            {filteredPages.map((page) => (
              <div key={page.id} className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{page.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{page.sectionLabel}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {page.path && <code className="rounded bg-muted px-2 py-1 text-xs text-muted-foreground">{page.path}</code>}
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${page.pageStatus === "REGISTERED" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" : "bg-muted text-muted-foreground"}`}>{page.pageStatus === "REGISTERED" ? "Registered" : "Planned"}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300">
        <p className="font-semibold">Management controls are being separated from the page catalogue.</p>
        <p className="mt-1">Create, edit, hide, reorder and permission assignment will require a protected backend page-registry API. Registered pages are active routes; planned entries are visible in the roadmap but are not clickable or enabled.</p>
      </div>
    </AdminPageContainer>
  );
}
