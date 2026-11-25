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
    setActive(0);
  }

  function onInputKeyDown(event) {
    if (event.key === "ArrowDown" && results.length) {
      event.preventDefault();
      setActive((value) => Math.min(value + 1, results.length - 1));
    }
    if (event.key === "ArrowUp" && results.length) {
      event.preventDefault();
      setActive((value) => Math.max(value - 1, 0));
    }
    if (event.key === "Enter" && results[active]) openResult(results[active].path);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-background/80 px-3 py-2 text-sm text-muted-foreground shadow-sm transition-all hover:border-primary/50 hover:bg-accent/40 hover:text-foreground"
        aria-label="Search all menus"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-4 w-4 shrink-0 transition-transform group-hover:scale-110" aria-hidden="true">
          <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.2 4.2" />
        </svg>
        <span className="hidden sm:inline">Search menus and pages</span>
        <span className="sm:hidden">Search</span>
        <kbd className="ml-1 hidden rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground shadow-sm sm:inline">Ctrl K</kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex h-[100dvh] w-screen items-stretch justify-stretch overflow-hidden bg-slate-950/75 p-0 backdrop-blur-md"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Search all menus"
            className="flex h-full min-h-0 w-full max-w-none flex-col overflow-hidden rounded-none border-0 bg-card shadow-none"
          >
            <div className="shrink-0 border-b border-border bg-gradient-to-r from-primary/10 via-transparent to-accent/10 px-4 pb-4 pt-4 sm:px-8 sm:pb-6 sm:pt-6 lg:px-12">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM8 8h8M8 12h5" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Quick navigation</p>
                    <p className="text-xs text-muted-foreground">Find a page or jump to a workspace</p>
                  </div>
                </div>
                <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-border bg-background/70 px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" aria-label="Close search">
                  Close <kbd className="ml-1 rounded border border-border px-1 py-0.5 text-[9px]">Esc</kbd>
                </button>
              </div>

              <div className="mx-auto flex w-full max-w-5xl items-center gap-3 rounded-xl border border-border bg-background px-3 shadow-sm transition-all focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5 shrink-0 text-primary" aria-hidden="true">
                  <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.2 4.2" />
                </svg>
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => { setQuery(event.target.value); setActive(0); }}
                  onKeyDown={onInputKeyDown}
                  placeholder="Search menus, pages, settings..."
                  className="h-14 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
                  aria-label="Search menus and pages"
                />
                {query && (
                  <button type="button" onClick={() => { setQuery(""); setActive(0); }} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" aria-label="Clear search">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12" /></svg>
                  </button>
                )}
                <kbd className="hidden rounded-md border border-border bg-card px-2 py-1 text-[10px] text-muted-foreground sm:inline">ENTER</kbd>
              </div>
            </div>

            <div className="mx-auto flex w-full max-w-5xl shrink-0 items-center justify-between px-4 pb-2 pt-5 sm:px-8 lg:px-12">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{query ? "Search results" : "Suggested destinations"}</p>
              <span className="text-[10px] tabular-nums text-muted-foreground">{results.length} {results.length === 1 ? "result" : "results"}</span>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-6 sm:px-8 lg:px-12">
              {results.length ? (
                <div className="mx-auto w-full max-w-5xl space-y-2">
                  {results.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActive(index)}
                      onClick={() => openResult(item.path)}
                      className={`group flex w-full items-center gap-3 rounded-xl border px-4 py-4 text-left transition-all sm:px-5 ${active === index ? "border-primary/25 bg-primary/10 shadow-sm" : "border-transparent text-foreground hover:border-border hover:bg-background"}`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${active === index ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground group-hover:bg-accent group-hover:text-foreground"}`}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                          <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h4A1.5 1.5 0 0 1 11 5.5v4A1.5 1.5 0 0 1 9.5 11h-4A1.5 1.5 0 0 1 4 9.5zM13 5.5A1.5 1.5 0 0 1 14.5 4h4A1.5 1.5 0 0 1 20 5.5v4a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 13 9.5zM4 14.5A1.5 1.5 0 0 1 5.5 13h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 9.5 20h-4A1.5 1.5 0 0 1 4 18.5zM13 14.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5z" />
                        </svg>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-sm font-semibold ${active === index ? "text-foreground" : "text-foreground"}`}>{settings.menuLabels?.[item.id] || item.label || item.pageTitle}</span>
                        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="truncate">{item.sectionLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate font-mono opacity-75">{item.path}</span>
                        </span>
                      </span>
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-sm transition-all ${active === index ? "translate-x-0 bg-primary/15 text-primary opacity-100" : "-translate-x-1 text-muted-foreground opacity-0 group-hover:translate-x-0 group-hover:opacity-100"}`} aria-hidden="true">↗</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-background text-muted-foreground">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="h-6 w-6" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.2 4.2" /></svg>
                  </span>
                  <p className="text-sm font-semibold text-foreground">No matching pages</p>
                  <p className="mt-1 max-w-xs text-xs text-muted-foreground">Try another keyword or check the spelling.</p>
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-background/60 px-4 py-3 text-[10px] text-muted-foreground sm:px-8 lg:px-12">
              <span>Only configured and accessible routes are shown</span>
              <span className="flex items-center gap-2">
                <span><kbd className="rounded border border-border bg-card px-1.5 py-0.5">↑</kbd> <kbd className="rounded border border-border bg-card px-1.5 py-0.5">↓</kbd> Navigate</span>
                <span><kbd className="rounded border border-border bg-card px-1.5 py-0.5">↵</kbd> Open</span>
              </span>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
