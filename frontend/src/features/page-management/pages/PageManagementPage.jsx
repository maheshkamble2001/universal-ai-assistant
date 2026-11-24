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
        <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">Total page entries</p><p className="mt-1 text-2xl font-semibold text-slate-900">{pages.length}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">Navigation groups</p><p className="mt-1 text-2xl font-semibold text-slate-900">{adminNavigation.filter((section) => section.children?.length).length}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">Registered pages</p><p className="mt-1 text-2xl font-semibold text-slate-900">{pages.filter((page) => page.pageStatus === "REGISTERED").length}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">Planned pages</p><p className="mt-1 text-2xl font-semibold text-slate-900">{pages.filter((page) => page.pageStatus === "PLANNED").length}</p></div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-semibold text-slate-900">Page catalogue</h2><p className="mt-1 text-xs text-slate-500">Each entry opens its own page; groups only organize navigation.</p></div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search page or route" aria-label="Search pages" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <select value={sectionFilter} onChange={(event) => setSectionFilter(event.target.value)} aria-label="Filter by management group" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="ALL">All management groups</option>
              {sections.map((section) => <option key={section} value={section}>{section}</option>)}
            </select>
          </div>
        </div>
        {filteredPages.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No pages match your filters.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredPages.map((page) => (
              <div key={page.id} className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{page.label}</p>
                  <p className="mt-1 text-xs text-slate-500">{page.sectionLabel}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {page.path && <code className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-600">{page.path}</code>}
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${page.pageStatus === "REGISTERED" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{page.pageStatus === "REGISTERED" ? "Registered" : "Planned"}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">Management controls are being separated from the page catalogue.</p>
        <p className="mt-1">Create, edit, hide, reorder and permission assignment will require a protected backend page-registry API. Registered pages are active routes; planned entries are visible in the roadmap but are not clickable or enabled.</p>
      </div>
    </AdminPageContainer>
  );
}
