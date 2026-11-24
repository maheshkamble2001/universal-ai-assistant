import { useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import PageSection from "../../../components/common/PageSection";
import useTheme from "../../../hooks/useTheme";
import MenuManager from "../components/MenuManager";
import { designTemplates } from "../designTemplates";
import { adminNavigation } from "../../../config/adminNavigation";

const STORAGE_KEY = "uaa-admin-settings";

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
        };
        const next = { ...settings };
        for (const [key, values] of Object.entries(allowed)) {
          if (values.includes(imported[key])) next[key] = imported[key];
        }
        const validMenuIds = new Set(adminNavigation.flatMap((section) => [section.id, ...(section.children || []).map((item) => item.id)]));
        if (Array.isArray(imported.hiddenMenuIds)) next.hiddenMenuIds = imported.hiddenMenuIds.filter((id) => validMenuIds.has(id));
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    localStorage.setItem("uaa-theme", settings.theme);
    setSaved(true);
  }

  function resetSettings() {
    resetGlobalSettings();
    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem("uaa-theme", "light");
    setSaved(true);
  }

  return (
    <AdminPageContainer>
      <PageHeader title="Admin Settings" description="Customize the administration workspace, appearance, colors, language and interface preferences." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div><p className="text-sm font-semibold text-foreground">Customization preferences</p><p className="mt-1 text-xs text-muted-foreground">Preview changes immediately. Save to keep them on this browser.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportSettings} className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-background">Export JSON</button>
          <label className="cursor-pointer rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-background">Import JSON<input type="file" accept="application/json,.json" onChange={importSettings} className="sr-only" /></label>
          <button type="button" onClick={resetSettings} className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-background">Reset</button>
          <button type="button" onClick={saveSettings} disabled={saved} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">{saved ? "Saved" : "Save settings"}</button>
        </div>
      </div>

      <PageSection title="Full project design studio" description="Choose a complete visual design. Changes preview immediately across the admin interface; save to keep them.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {designTemplates.map((template) => (
            <button key={template.id} type="button" onClick={() => {
              updateSettings({
                designTemplate: template.id,
                designStyle: template.style,
                layout: template.layout || "sidebar",
                theme: template.theme || "light",
                primary: template.primary,
                accent: template.accent,
                background: template.background,
                card: template.card,
                border: template.border,
              });
              setSaved(false);
            }} className={`overflow-hidden rounded-xl border text-left transition-all ${settings.designTemplate === template.id ? "border-primary ring-2 ring-primary" : "border-border hover:border-primary"}`}>
              <div className="flex h-20 items-center gap-2 p-3" style={{ background: template.background }}>
                <div className="h-full w-1/4 rounded-md border" style={{ background: template.card, borderColor: template.border }} />
                <div className="flex flex-1 flex-col gap-2">
                  <span className="h-3 w-3/4 rounded" style={{ background: template.primary }} />
                  <span className="h-3 w-full rounded" style={{ background: template.accent }} />
                  <span className="h-3 w-1/2 rounded" style={{ background: template.border }} />
                </div>
              </div>
              <div className="p-3">
                <p className="text-sm font-semibold text-foreground">{template.name}</p>
                <p className="mt-1 min-h-9 text-xs text-muted-foreground">{template.description}</p>
                <p className="mt-2 text-xs font-semibold text-primary">{settings.designTemplate === template.id ? "Currently selected" : "Preview & select"}</p>
              </div>
            </button>
          ))}
        </div>
      </PageSection>

      <PageSection title="Admin panel layouts" description="Choose the general workspace arrangement. Layout selection is saved as a preference.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[["sidebar","Sidebar"],["topbar","Top navigation (coming soon)"],["compact","Compact spacing"],["wide","Full width"]].map(([id,label]) => (
            <button key={id} type="button" disabled={id === "topbar"} onClick={() => update("layout",id)} className={`rounded-xl border p-4 text-left transition-colors ${settings.layout===id ? "border-primary bg-accent" : "border-border hover:bg-background"} disabled:cursor-not-allowed disabled:opacity-50`}>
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
          <label className="text-sm font-medium text-foreground">Sidebar position<select value={settings.sidebarPosition} onChange={(e)=>update("sidebarPosition",e.target.value)} className="mt-2 w-full rounded-lg border border-border bg-card px-3 py-2"><option value="left">Left</option><option value="right">Right</option></select></label>
          <label className="text-sm font-medium text-foreground">Interface density<select value={settings.density} onChange={(e)=>update("density",e.target.value)} className="mt-2 w-full rounded-lg border border-border bg-card px-3 py-2"><option value="comfortable">Comfortable</option><option value="compact">Compact</option><option value="spacious">Spacious</option></select></label>
        </div>
      </PageSection>

      <PageSection title="Themes" description="Select a light or dark appearance for the admin workspace.">
        <div className="flex flex-wrap gap-3">
          {[["light","Light"],["dark","Dark"]].map(([id,label])=><button key={id} type="button" onClick={()=>update("theme",id)} className={`rounded-xl border px-5 py-4 text-sm font-semibold ${settings.theme===id ? "border-primary bg-accent text-accent-foreground" : "border-border text-foreground"}`}>{label} theme</button>)}
        </div>
      </PageSection>

      <PageSection title="Color combinations" description="Choose a preset or customize the main interface colors.">
        <div className="flex flex-wrap gap-3">{presets.map((preset)=><button key={preset.id} type="button" onClick={()=>{update("primary",preset.primary);update("accent",preset.accent);}} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-foreground"><span className="h-5 w-5 rounded-full" style={{background:preset.primary}}/><span>{preset.label}</span></button>)}</div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[["primary","Primary color"],["accent","Accent color"],["background","Background color"],["card","Card surface"],["border","Border color"]].map(([key,label])=><label key={key} className="text-sm font-medium text-foreground">{label}<div className="mt-2 flex items-center gap-3 rounded-lg border border-border p-2"><input aria-label={label} type="color" value={settings[key]} onChange={(e)=>update(key,e.target.value)} className="h-9 w-12 cursor-pointer border-0 bg-transparent"/><code className="text-xs text-muted-foreground">{settings[key]}</code></div></label>)}
        </div>
        <div className="mt-4 rounded-xl border border-border p-4" style={{background:settings.background}}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold" style={{color:settings.theme==="dark"?"#f8fafc":"#0f172a"}}>Live color preview</p><p className="mt-1 text-xs" style={{color:settings.theme==="dark"?"#cbd5e1":"#475569"}}>Sample card and action button</p></div><button type="button" className="rounded-lg px-4 py-2 text-sm font-semibold text-white" style={{background:settings.primary}}>Primary action</button></div></div>
      </PageSection>

      <PageSection title="Language & typography" description="Set the preferred interface language and text scale. Full translation coverage will be added in the localization phase.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-foreground">Admin interface language<select value={settings.language} onChange={(e)=>update("language",e.target.value)} className="mt-2 w-full rounded-lg border border-border bg-card px-3 py-2"><option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option></select></label>
          <label className="text-sm font-medium text-foreground">Text size<select value={settings.fontSize} onChange={(e)=>update("fontSize",e.target.value)} className="mt-2 w-full rounded-lg border border-border bg-card px-3 py-2"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label>
        </div>
        <p className="mt-3 rounded-lg bg-background p-3 text-xs text-muted-foreground">Language selection is stored now; translating every admin label requires a separate localization implementation. Layout presets are stored as preferences; applying alternate navigation structures will be developed separately.</p>
      </PageSection>

      {feedback && <p role="status" className="mb-4 rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">{feedback}</p>}

      <PageSection title="Menu & submenu manager" description="Reorder or hide sidebar menus and submenu entries. Route permissions remain unchanged.">
        <MenuManager onChange={() => setSaved(false)} />
      </PageSection>

      <PageSection title="Other preferences" description="Additional workspace behavior settings.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border p-3"><p className="text-sm font-semibold text-foreground">Settings storage</p><p className="mt-1 text-xs text-muted-foreground">Browser local storage on this device</p></div>
          <div className="rounded-lg border border-border p-3"><p className="text-sm font-semibold text-foreground">Access control</p><p className="mt-1 text-xs text-muted-foreground">Page is inside the existing Master Admin protected routes</p></div>
        </div>
      </PageSection>
    </AdminPageContainer>
  );
}
