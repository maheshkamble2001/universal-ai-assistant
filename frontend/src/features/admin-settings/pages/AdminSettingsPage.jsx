import { useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import PageSection from "../../../components/common/PageSection";
import useTheme from "../../../hooks/useTheme";
import MenuManager from "../components/MenuManager";
import { designTemplates } from "../designTemplates";
import { adminNavigation } from "../../../config/adminNavigation";

const presets = [
  { id: "indigo", label: "Indigo", primary: "#4f46e5", accent: "#eef2ff" },
  { id: "blue", label: "Ocean Blue", primary: "#2563eb", accent: "#dbeafe" },
  { id: "emerald", label: "Emerald", primary: "#059669", accent: "#d1fae5" },
  { id: "violet", label: "Violet", primary: "#7c3aed", accent: "#ede9fe" },
  { id: "rose", label: "Rose", primary: "#e11d48", accent: "#ffe4e6" },
];

export default function AdminSettingsPage() {
  const { settings, updateSettings, resetSettings: resetGlobalSettings } = useTheme();
  const [saved, setSaved] = useState(true);
  const [feedback, setFeedback] = useState("");

  function update(key, value) {
    updateSettings({ [key]: value });
    setSaved(false);
  }

  function exportSettings() {
    const file = new Blob([JSON.stringify(settings, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "universal-ai-admin-settings.json";
    link.click();
    URL.revokeObjectURL(url);
    setFeedback("Settings backup exported.");
  }

  function importSettings(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result));
        const allowed = {
          theme: ["light", "dark"],
          layout: ["sidebar", "topbar", "compact", "wide"],
          sidebarPosition: ["left", "right"],
          density: ["comfortable", "compact", "spacious"],
          language: ["en", "mr", "hi"],
          fontSize: ["small", "medium", "large"],
          designTemplate: designTemplates.map((template) => template.id),
          designStyle: ["classic", "modern", "minimal", "midnight", "glass"],
          projectDesign: ["futuristic", "glass", "minimal", "classic"],
          sidebarStyle: ["elevated", "minimal", "dark", "glass", "gradient"],
          navbarStyle: ["floating", "minimal", "solid", "glass", "pill"],
          userDashboardDesign: ["cards", "analytics", "minimal", "focus", "workspace", "compact"],
          pageComponentStyle: ["futuristic", "glass", "soft", "minimal"],
          scrollbarStyle: ["futuristic", "slim", "rounded", "high-contrast"],
        };
        const next = { ...settings };
        for (const [key, values] of Object.entries(allowed)) {
          if (values.includes(imported[key])) next[key] = imported[key];
        }
        const validMenuIds = new Set(adminNavigation.flatMap((section) => [section.id, ...(section.children || []).map((item) => item.id)]));
        if (Array.isArray(imported.hiddenMenuIds)) next.hiddenMenuIds = imported.hiddenMenuIds.filter((id) => validMenuIds.has(id));
        if (imported.menuIcons && typeof imported.menuIcons === "object" && !Array.isArray(imported.menuIcons)) {
          next.menuIcons = Object.fromEntries(Object.entries(imported.menuIcons).filter(([id, icon]) => validMenuIds.has(id) && typeof icon === "string").map(([id, icon]) => [id, icon.slice(0, 8)]));
        }
        if (Array.isArray(imported.customMenuGroups)) {
          const validRouteIds = new Set(adminNavigation.flatMap((section) => [
            ...(section.path ? [section.id] : []),
            ...(section.children || []).filter((item) => item.path).map((item) => item.id),
          ]));
          const assigned = new Set();
          next.customMenuGroups = imported.customMenuGroups
            .filter((group) => group && typeof group.id === "string" && typeof group.label === "string")
            .slice(0, 30)
            .map((group) => {
              const items = Array.isArray(group.items) ? group.items.filter((id) => {
                if (!validRouteIds.has(id) || assigned.has(id)) return false;
                assigned.add(id);
                return true;
              }) : [];
              return {
                id: group.id.slice(0, 64),
                label: group.label.slice(0, 48),
                icon: typeof group.icon === "string" ? group.icon.slice(0, 8) : "✦",
                items,
              };
            });
        }
        if (imported.pageLayoutPresets && typeof imported.pageLayoutPresets === "object" && !Array.isArray(imported.pageLayoutPresets)) {
          const validPaths = new Set(adminNavigation.flatMap((section) => [section, ...(section.children || [])]).filter((item) => item.path).map((item) => item.path));
          next.pageLayoutPresets = Object.fromEntries(Object.entries(imported.pageLayoutPresets).filter(([pagePath, preset]) => validPaths.has(pagePath) && ["standard", "wide", "compact", "comfortable", "focus"].includes(preset)));
        }
        if (imported.menuLabels && typeof imported.menuLabels === "object" && !Array.isArray(imported.menuLabels)) {
          next.menuLabels = Object.fromEntries(Object.entries(imported.menuLabels).filter(([id, label]) =>
            validMenuIds.has(id) && typeof label === "string"
          ).map(([id, label]) => [id, label.trim().slice(0, 48)]));
        }
        if (Array.isArray(imported.menuOrder)) {
          const validOrder = imported.menuOrder.filter((id) => adminNavigation.some((section) => section.id === id));
          next.menuOrder = [...new Set(validOrder.concat(adminNavigation.map((section) => section.id)))];
        }
        if (imported.submenuOrder && typeof imported.submenuOrder === "object" && !Array.isArray(imported.submenuOrder)) {
          next.submenuOrder = Object.fromEntries(Object.entries(imported.submenuOrder).filter(([sectionId, ids]) =>
            adminNavigation.some((section) => section.id === sectionId) && Array.isArray(ids)
          ).map(([sectionId, ids]) => {
            const section = adminNavigation.find((item) => item.id === sectionId);
            const validIds = ids.filter((id) => section.children?.some((child) => child.id === id));
            return [sectionId, [...new Set(validIds.concat((section.children || []).map((child) => child.id)))]];
          }));
        }
        for (const key of ["primary", "accent", "background", "card", "border"]) {
          if (typeof imported[key] === "string" && /^#[0-9a-fA-F]{6}$/.test(imported[key])) {
            next[key] = imported[key];
          }
        }
        updateSettings(next);
        setSaved(false);
        setFeedback("Backup loaded as a draft. Review it and select Save settings to apply permanently.");
      } catch {
        setFeedback("Could not import this file. Please choose a valid settings JSON backup.");
      }
      event.target.value = "";
    };
    reader.readAsText(file);
  }

  function saveSettings() {
    setSaved(true);
    setFeedback("Settings saved on this browser for the current signed-in account.");
  }

  function resetSettings() {
    resetGlobalSettings();
    setSaved(true);
  }

  return (
    <AdminPageContainer className="relative">
      <PageHeader title="Admin Settings" description="Customize the administration workspace, appearance, colors, language and interface preferences." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/80 p-5 shadow-sm">
        <div><p className="text-sm font-semibold text-foreground">Customization preferences</p><p className="mt-1 text-xs text-muted-foreground">Preview changes immediately. Save to keep them on this browser.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportSettings} className="rounded-xl border border-border bg-card px-3 py-2.5 text-foreground transition hover:border-violet-400/50 hover:bg-background text-sm font-medium text-foreground hover:bg-background">Export JSON</button>
          <label className="cursor-pointer rounded-xl border border-border bg-card px-3 py-2.5 text-foreground transition hover:border-violet-400/50 hover:bg-background text-sm font-medium text-foreground hover:bg-background">Import JSON<input type="file" accept="application/json,.json" onChange={importSettings} className="sr-only" /></label>
          <button type="button" onClick={resetSettings} className="rounded-xl border border-border bg-card px-3 py-2.5 text-foreground transition hover:border-violet-400/50 hover:bg-background text-sm font-medium text-foreground hover:bg-background">Reset</button>
          <button type="button" onClick={saveSettings} disabled={saved} className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-primary-foreground">{saved ? "Saved" : "Save settings"}</button>
        </div>
      </div>

      <PageSection title="Full project Design Studio" description="One master design controls the visual language across Login, Admin, Dashboard, Chat, Knowledge, Settings, forms, cards, dialogs, navigation and scrollbars. Selecting a mode replaces the previous visual preset.">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { id: "futuristic", name: "Futuristic Control Room", description: "Dark navy surfaces, violet and cyan accents, luminous focus states and layered panels.", theme: "dark", style: "futuristic", primary: "#8b5cf6", accent: "#252044", background: "#080f1e", card: "#101b2d", border: "#263b55", page: "futuristic", scrollbar: "futuristic", sidebar: "dark", navbar: "glass" },
            { id: "glass", name: "Glass Workspace", description: "Translucent surfaces, soft blur, subtle borders and airy depth.", theme: "light", style: "glass", primary: "#6366f1", accent: "#e0e7ff", background: "#eef2ff", card: "#ffffff", border: "#c7d2fe", page: "glass", scrollbar: "rounded", sidebar: "glass", navbar: "glass" },
            { id: "minimal", name: "Minimal Studio", description: "Quiet neutral surfaces, restrained shadows and compact visual hierarchy.", theme: "light", style: "minimal", primary: "#475569", accent: "#e2e8f0", background: "#f8fafc", card: "#ffffff", border: "#cbd5e1", page: "minimal", scrollbar: "slim", sidebar: "minimal", navbar: "minimal" },
            { id: "classic", name: "Classic Professional", description: "Familiar enterprise styling with clear contrast and conventional controls.", theme: "light", style: "classic", primary: "#4f46e5", accent: "#eef2ff", background: "#f8fafc", card: "#ffffff", border: "#e2e8f0", page: "soft", scrollbar: "rounded", sidebar: "elevated", navbar: "solid" },
          ].map((design) => (
            <button key={design.id} type="button" aria-pressed={(settings.projectDesign || "futuristic") === design.id} onClick={() => {
              updateSettings({
                projectDesign: design.id,
                designTemplate: design.id,
                designStyle: design.style,
                theme: design.theme,
                primary: design.primary,
                accent: design.accent,
                background: design.background,
                card: design.card,
                border: design.border,
                pageComponentStyle: design.page,
                scrollbarStyle: design.scrollbar,
                sidebarStyle: design.sidebar,
                navbarStyle: design.navbar,
              });
              setSaved(false);
              setFeedback(design.name + " applied as the project-wide design draft. Select Save settings to keep it.");
            }} className={`project-design-option overflow-hidden rounded-2xl border text-left transition-all hover:-translate-y-0.5 ${(settings.projectDesign || "futuristic") === design.id ? "border-primary ring-2 ring-primary" : "border-border hover:border-primary"}`}>
              <div className="project-design-preview flex h-24 items-center gap-2 p-3" style={{ background: design.background }}>
                <div className="h-full w-1/4 rounded-lg border" style={{ background: design.card, borderColor: design.border }} />
                <div className="flex flex-1 flex-col gap-2">
                  <span className="h-3 w-3/4 rounded-full" style={{ background: design.primary }} />
                  <span className="h-3 w-full rounded-md" style={{ background: design.accent }} />
                  <div className="flex gap-1"><span className="h-7 flex-1 rounded-md border" style={{ background: design.card, borderColor: design.border }} /><span className="h-7 flex-1 rounded-md border" style={{ background: design.card, borderColor: design.border }} /></div>
                </div>
              </div>
              <div className="p-4">
                <p className="text-sm font-semibold text-foreground">{design.name}</p>
                <p className="mt-1 min-h-12 text-xs leading-5 text-muted-foreground">{design.description}</p>
                <p className="mt-3 text-xs font-semibold text-primary">{(settings.projectDesign || "futuristic") === design.id ? "Active project design" : "Replace current design"}</p>
              </div>
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-xl border border-border bg-background/70 p-3 text-xs leading-5 text-muted-foreground">
          This is the master visual preset. It changes shared theme tokens and component styles without changing page routes, APIs, authentication, permissions, stored business data or AI behavior. Other fine-tuning controls below remain available as optional overrides.
        </div>
      </PageSection>

      <PageSection title="Admin panel layouts" description="Choose the general workspace arrangement. Layout selection is saved as a preference.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[["sidebar","Sidebar"],["topbar","Top navigation"],["compact","Compact spacing"],["wide","Full width"]].map(([id,label]) => (
            <button key={id} type="button" onClick={() => update("layout",id)} className={`rounded-2xl border p-4 text-left shadow-sm transition-colors ${settings.layout===id ? "border-primary bg-accent" : "border-border hover:bg-background"} disabled:cursor-not-allowed disabled:opacity-50`}>
              <div className="mb-3 flex h-16 items-center gap-2 rounded-lg bg-background p-2">
                {id === "sidebar" && <><span className="h-full w-1/4 rounded bg-primary/30"/><span className="h-3 flex-1 rounded bg-muted"/></>}
                {id === "topbar" && <span className="h-3 w-full rounded bg-primary/30"/>}
                {id === "compact" && <><span className="h-full w-3 rounded bg-primary/50"/><span className="h-3 flex-1 rounded bg-muted"/></>}
                {id === "wide" && <span className="h-3 w-full rounded bg-muted"/>}
              </div>
              <span className="text-sm font-semibold text-foreground">{label}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{settings.layout===id ? "Selected" : "Select layout"}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-foreground">Sidebar position<select value={settings.sidebarPosition} onChange={(e)=>update("sidebarPosition",e.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15"><option value="left">Left</option><option value="right">Right</option></select></label>
          <label className="text-sm font-medium text-foreground">Interface density<select value={settings.density} onChange={(e)=>update("density",e.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15"><option value="comfortable">Comfortable</option><option value="compact">Compact</option><option value="spacious">Spacious</option></select></label>
        </div>
      </PageSection>

      <PageSection title="Themes" description="Select a light or dark appearance for the admin workspace.">
        <div className="flex flex-wrap gap-3">
          {[["light","Light"],["dark","Dark"]].map(([id,label])=><button key={id} type="button" onClick={()=>update("theme",id)} className={`rounded-2xl border px-5 py-4 text-sm font-semibold transition hover:-translate-y-0.5 ${settings.theme===id ? "border-primary bg-accent text-accent-foreground" : "border-border text-foreground"}`}>{label} theme</button>)}
        </div>
      </PageSection>

      <PageSection title="Color combinations" description="Choose a preset or customize the main interface colors.">
        <div className="flex flex-wrap gap-3">{presets.map((preset)=><button key={preset.id} type="button" onClick={()=>{update("primary",preset.primary);update("accent",preset.accent);}} className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 text-foreground transition hover:border-violet-400/50 hover:bg-background text-sm text-foreground"><span className="h-5 w-5 rounded-full" style={{background:preset.primary}}/><span>{preset.label}</span></button>)}</div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[["primary","Primary color"],["accent","Accent color"],["background","Background color"],["card","Card surface"],["border","Border color"]].map(([key,label])=><label key={key} className="text-sm font-medium text-foreground">{label}<div className="mt-2 flex items-center gap-3 rounded-lg border border-border p-2"><input aria-label={label} type="color" value={settings[key]} onChange={(e)=>update(key,e.target.value)} className="h-9 w-12 cursor-pointer border-0 bg-transparent"/><code className="text-xs text-muted-foreground">{settings[key]}</code></div></label>)}
        </div>
        <div className="mt-4 rounded-2xl border border-border bg-card/70 p-5" style={{background:settings.background}}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold" style={{color:settings.theme==="dark"?"#f8fafc":"#0f172a"}}>Live color preview</p><p className="mt-1 text-xs" style={{color:settings.theme==="dark"?"#cbd5e1":"#475569"}}>Sample card and action button</p></div><button type="button" className="rounded-lg px-4 py-2 text-sm font-semibold text-white" style={{background:settings.primary}}>Primary action</button></div></div>
      </PageSection>

      <PageSection title="Language & typography" description="Set the preferred interface language and text scale. Full translation coverage will be added in the localization phase.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-foreground">Admin interface language<select value={settings.language} onChange={(e)=>update("language",e.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15"><option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option></select></label>
          <label className="text-sm font-medium text-foreground">Text size<select value={settings.fontSize} onChange={(e)=>update("fontSize",e.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label>
        </div>
        <p className="mt-3 rounded-lg bg-background p-3 text-xs text-muted-foreground">English, Marathi and Hindi navigation labels are available. Other page-specific content will be progressively translated as each feature module is localized.</p>
      </PageSection>

      {feedback && <p role="status" className="mb-4 rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">{feedback}</p>}

      <PageSection title="Page-wise layout presets" description="Choose an independent content layout for each existing Admin page. This does not change access permissions.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {adminNavigation.flatMap((section) => [section, ...(section.children || [])]).filter((item) => item.path).map((item) => (
            <label key={item.path} className="rounded-2xl border border-border bg-card/80 p-4 text-sm font-medium text-foreground">
              <span className="block">{settings.menuLabels?.[item.id] || item.label}</span>
              <select value={settings.pageLayoutPresets?.[item.path] || "standard"} onChange={(event) => update("pageLayoutPresets", { ...(settings.pageLayoutPresets || {}), [item.path]: event.target.value })} className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2">
                <option value="standard">Standard</option><option value="wide">Wide workspace</option><option value="compact">Compact workspace</option><option value="comfortable">Comfortable spacing</option><option value="focus">Focus mode</option>
              </select>
            </label>
          ))}
        </div>
      </PageSection>

      <PageSection title="Sidebar & Navbar design studio" description="Select distinct navigation presentation styles. These styles are applied to the actual Admin navigation.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-foreground">Sidebar design
            <select value={settings.sidebarStyle || "elevated"} onChange={(event) => update("sidebarStyle", event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15">
              <option value="elevated">Elevated panel</option><option value="minimal">Minimal clean</option><option value="dark">Dark contrast</option><option value="glass">Glass effect</option><option value="gradient">Gradient brand</option>
            </select>
          </label>
          <label className="text-sm font-medium text-foreground">Navbar design
            <select value={settings.navbarStyle || "floating"} onChange={(event) => update("navbarStyle", event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15">
              <option value="floating">Floating toolbar</option><option value="minimal">Minimal line</option><option value="solid">Solid surface</option><option value="glass">Glass toolbar</option><option value="pill">Pill navigation</option>
            </select>
          </label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card/70 p-5" data-sidebar-preview={settings.sidebarStyle}><p className="text-xs font-semibold text-muted-foreground">SIDEBAR PREVIEW</p><div className="mt-3 space-y-2"><div className="rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">◫ Overview</div><div className="rounded-lg px-3 py-2 text-sm text-foreground">⚙ Settings</div><div className="rounded-lg px-3 py-2 text-sm text-muted-foreground">♙ Users</div></div></div>
          <div className="rounded-2xl border border-border bg-card/70 p-5" data-navbar-preview={settings.navbarStyle}><p className="text-xs font-semibold text-muted-foreground">NAVBAR PREVIEW</p><div className="mt-3 flex flex-wrap gap-2"><span className="rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">Overview</span><span className="rounded-lg px-3 py-2 text-sm text-foreground">AI</span><span className="rounded-lg px-3 py-2 text-sm text-foreground">Users</span></div></div>
        </div>
      </PageSection>

      <PageSection title="Page component design" description="Control the shared visual style of page headers, sections, metric cards and data tables throughout the Admin workspace.">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
          <label className="text-sm font-medium text-foreground">Shared page component style
            <select value={settings.pageComponentStyle || "futuristic"} onChange={(event) => update("pageComponentStyle", event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15">
              <option value="futuristic">Futuristic — neon accents and depth</option>
              <option value="glass">Glass — translucent surfaces</option>
              <option value="soft">Soft — rounded and subtle</option>
              <option value="minimal">Minimal — clean and low contrast</option>
            </select>
            <span className="mt-2 block text-xs text-muted-foreground">Applies to shared page headers, sections, metric cards and data tables. Feature-specific content remains unchanged.</span>
          </label>
          <div className="rounded-2xl border border-border bg-card/80 p-4" data-page-component-preview={settings.pageComponentStyle || "futuristic"}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Live component preview</p>
            <div className="admin-page-section mt-3 rounded-xl border border-border bg-background p-3">
              <p className="text-sm font-semibold text-foreground">Analytics overview</p>
              <p className="mt-1 text-xs text-muted-foreground">Shared page section appearance</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="admin-metric-card rounded-lg border border-border bg-card p-3"><p className="text-[10px] text-muted-foreground">Requests</p><p className="mt-1 text-lg font-semibold text-foreground">128</p></div>
                <div className="admin-metric-card rounded-lg border border-border bg-card p-3"><p className="text-[10px] text-muted-foreground">Success</p><p className="mt-1 text-lg font-semibold text-foreground">98%</p></div>
              </div>
            </div>
          </div>
        </div>
      </PageSection>

      <PageSection title="Scrollbar design" description="Choose the scrollbar appearance used across the application, including nested panels, navigation, chat and data tables.">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
          <label className="text-sm font-medium text-foreground">Application scrollbar style
            <select value={settings.scrollbarStyle || "futuristic"} onChange={(event) => update("scrollbarStyle", event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15">
              <option value="futuristic">Futuristic — cyan hover and violet active</option>
              <option value="slim">Slim — discreet narrow scrollbar</option>
              <option value="rounded">Rounded — soft neutral scrollbar</option>
              <option value="high-contrast">High contrast — stronger visibility</option>
            </select>
            <span className="mt-2 block text-xs text-muted-foreground">The setting changes scrollbar thickness, track and thumb colors. Native scrolling behavior is preserved.</span>
          </label>
          <div className="rounded-2xl border border-border bg-card/80 p-4" data-scrollbar-preview={settings.scrollbarStyle || "futuristic"}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Scrollbar preview</p>
            <div className="mt-3 flex h-28 items-stretch gap-3 overflow-hidden rounded-xl border border-border bg-background p-3">
              <div className="min-w-0 flex-1 space-y-2 overflow-y-auto pr-2">
                {["Dashboard overview","AI operations","Knowledge library","Approval center","Security activity","Audit history"].map((item) => <div key={item} className="rounded-lg bg-muted px-3 py-2 text-xs text-foreground">{item}</div>)}
              </div>
              <div className="flex w-3 shrink-0 justify-center rounded-full bg-muted p-0.5"><div className="h-1/2 w-full rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" /></div>
            </div>
          </div>
        </div>
      </PageSection>

      <PageSection title="User dashboard design" description="Choose a preferred dashboard presentation preset for the user workspace.">
        <div className="grid gap-3 sm:grid-cols-3">
          {["cards","analytics","minimal","focus","workspace","compact"].map((design) => <button key={design} type="button" onClick={() => update("userDashboardDesign", design)} className={`rounded-xl border p-4 text-left capitalize ${settings.userDashboardDesign === design ? "border-primary bg-accent text-accent-foreground" : "border-border text-foreground"}`}><span className="block text-sm font-semibold">{design}</span><span className="mt-1 block text-xs opacity-70">{design === "analytics" ? "Charts and metrics first" : design === "minimal" ? "Clean, reduced interface" : design === "focus" ? "Task-focused workspace" : design === "workspace" ? "Panel-based workspace" : design === "compact" ? "Dense information layout" : "Card-based dashboard"}</span></button>)}
        </div>
      </PageSection>

      <PageSection title="Menu & submenu manager" description="Reorder or hide sidebar menus and submenu entries. Route permissions remain unchanged.">
        <MenuManager onChange={() => setSaved(false)} />
      </PageSection>

      <PageSection title="Other preferences" description="Additional workspace behavior settings.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-background/60 p-4"><p className="text-sm font-semibold text-foreground">Settings storage</p><p className="mt-1 text-xs text-muted-foreground">Browser local storage on this device</p></div>
          <div className="rounded-xl border border-border bg-background/60 p-4"><p className="text-sm font-semibold text-foreground">Access control</p><p className="mt-1 text-xs text-muted-foreground">Page is inside the existing Master Admin protected routes</p></div>
        </div>
      </PageSection>
    </AdminPageContainer>
  );
}
