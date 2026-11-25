import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminNavigation } from "../../../config/adminNavigation";
import useTheme from "../../../hooks/useTheme";

export default function GlobalMenuSearch() {
  const { settings } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const entries = useMemo(() => adminNavigation.flatMap((section) => [
    ...(section.path ? [{ ...section, sectionLabel: "Main menu" }] : []),
    ...(section.children || []).map((item) => ({ ...item, sectionLabel: section.label })),
  ]).filter((item) => item.path && !((settings.hiddenMenuIds || []).includes(item.id))).concat([{ id: "settings-workspace", label: "Settings & Preferences", path: "/admin/settings", sectionLabel: "Profile" }]), [settings.hiddenMenuIds]);
  const results = entries.filter((item) => {
    const label = settings.menuLabels?.[item.id] || item.label || item.pageTitle || "";
    const section = settings.menuLabels?.[item.sectionId] || item.sectionLabel || "";
    const haystack = `${label} ${section} ${item.path}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  }).slice(0, 8);

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function openResult(path) {
    navigate(path);
    setOpen(false);
    setQuery("");
  }

  function onInputKeyDown(event) {
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((value) => Math.min(value + 1, results.length - 1)); }
    if (event.key === "ArrowUp") { event.preventDefault(); setActive((value) => Math.max(value - 1, 0)); }
    if (event.key === "Enter" && results[active]) openResult(results[active].path);
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground" aria-label="Search all menus">
        <span aria-hidden="true">⌕</span><span className="hidden sm:inline">Search menus and pages</span><span className="sm:hidden">Search</span><kbd className="ml-2 hidden rounded border border-border px-1.5 py-0.5 text-[10px] sm:inline">Ctrl K</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/60 px-4 pt-[12vh]" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-label="Search all menus" className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            <div className="flex items-center gap-3 border-b border-border px-4">
              <span aria-hidden="true" className="text-xl text-muted-foreground">⌕</span>
              <input autoFocus value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={onInputKeyDown} placeholder="Search menus, pages, settings..." className="h-14 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none" />
              <kbd className="rounded border border-border px-2 py-1 text-[10px] text-muted-foreground">ESC</kbd>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-2">
              {results.length ? results.map((item, index) => (
                <button key={item.id} type="button" onMouseEnter={() => setActive(index)} onClick={() => openResult(item.path)} className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-left ${active === index ? "bg-accent text-accent-foreground" : "text-foreground hover:bg-background"}`}>
                  <span><span className="block text-sm font-medium">{settings.menuLabels?.[item.id] || item.label || item.pageTitle}</span><span className="mt-0.5 block text-xs opacity-70">{item.sectionLabel} · {item.path}</span></span><span aria-hidden="true">↗</span>
                </button>
              )) : <p className="px-3 py-8 text-center text-sm text-muted-foreground">No accessible menu or page found.</p>}
            </div>
            <div className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">Search only includes configured, accessible routes. Use ↑ ↓ and Enter to navigate.</div>
          </section>
        </div>
      )}
    </>
  );
}
