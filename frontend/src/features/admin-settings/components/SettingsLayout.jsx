import { Outlet, Link } from "react-router-dom";
import GlobalMenuSearch from "../../admin-shell/components/GlobalMenuSearch";
import { useState } from "react";

const sections = [
  { id: "design", label: "Design Studio", icon: "✦", group: "Workspace" },
  { id: "layout", label: "Layout & Density", icon: "▦", group: "Workspace" },
  { id: "colors", label: "Brand Colors", icon: "◉", group: "Workspace" },
  { id: "language", label: "Language & Typography", icon: "文", group: "Preferences" },
  { id: "page-layouts", label: "Page Layouts", icon: "▤", group: "Preferences" },
  { id: "dashboard", label: "Dashboard Design", icon: "▥", group: "Preferences" },
  { id: "navigation", label: "Menu Configuration", icon: "☷", group: "Administration" },
  { id: "preferences", label: "Other Preferences", icon: "⚙", group: "Administration" },
];

export default function SettingsLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("design");
  const groups = [...new Set(sections.map((item) => item.group))];

  function goToSection(id) {
    setActiveSection(id);
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    setMobileOpen(false);
  }

  return (
    <div data-experience="master-admin" className="master-admin-shell min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/admin" className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-background">← Back to workspace</Link>
          <div className="hidden h-8 w-px bg-border sm:block" />
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Master Admin</p><h1 className="text-sm font-bold sm:text-base">Settings</h1></div>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/chat" className="rounded-lg border border-primary/20 bg-primary/10 px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary/15">✦ Open Aether AI</Link>
          <GlobalMenuSearch />
          <button type="button" onClick={() => setMobileOpen((value) => !value)} className="rounded-lg border border-border px-3 py-2 text-sm md:hidden" aria-expanded={mobileOpen}>Sections</button>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-[1800px]">
        <aside className={`fixed inset-y-16 left-0 z-30 w-72 overflow-y-auto border-r border-border bg-card p-4 transition-transform md:sticky md:top-16 md:h-[calc(100vh-4rem)] md:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="mb-6 rounded-2xl border border-primary/20 bg-primary/5 p-4">
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-lg text-primary">⚙</div>
            <p className="text-sm font-semibold">Settings workspace</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">A dedicated space for configuring your application.</p>
          </div>
          {groups.map((group) => (
            <div key={group} className="mb-5">
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{group}</p>
              <nav aria-label={group} className="space-y-1">
                {sections.filter((item) => item.group === group).map((item) => (
                  <a key={item.id} href={`#${item.id}`} onClick={() => goToSection(item.id)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${activeSection === item.id ? "bg-accent font-semibold text-accent-foreground" : "text-muted-foreground hover:bg-background hover:text-foreground"}`}>
                    <span className="w-5 text-center" aria-hidden="true">{item.icon}</span>{item.label}
                  </a>
                ))}
              </nav>
            </div>
          ))}
        </aside>
        {mobileOpen && <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close settings navigation" className="fixed inset-0 z-20 bg-slate-950/40 md:hidden" />}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1400px]"><Outlet /></div>
        </main>
      </div>
    </div>
  );
}
