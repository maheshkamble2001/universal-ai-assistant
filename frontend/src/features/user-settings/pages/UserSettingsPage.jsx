import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import useTheme from "../../../hooks/useTheme";

const sections = [
  { id: "general", label: "General", icon: "⌂", group: "Account" },
  { id: "appearance", label: "Appearance & Design Studio", icon: "✦", group: "Personalization" },
  { id: "ai", label: "AI Configuration", icon: "◈", group: "AI Preferences" },
  { id: "voice", label: "Voice & Language", icon: "♫", group: "AI Preferences" },
  { id: "security", label: "Security & Privacy", icon: "◇", group: "Privacy & Data" },
  { id: "storage", label: "Data & Storage", icon: "▤", group: "Privacy & Data" },
  { id: "notifications", label: "Notifications", icon: "♧", group: "Personalization" },
  { id: "integrations", label: "Integrations & Resources", icon: "⌘", group: "Platform" },
  { id: "automation", label: "Automation & Autonomy", icon: "⟳", group: "Platform" },
  { id: "backup", label: "Backup & Recovery", icon: "▣", group: "Privacy & Data" },
  { id: "performance", label: "Performance", icon: "⚡", group: "Personalization" },
  { id: "history", label: "Configuration History", icon: "◷", group: "Privacy & Data" },
];

const defaults = {
  responseStyle: "balanced",
  responseDetail: "standard",
  preferredModelProfile: "admin-managed",
  voiceOutput: false,
  voiceStyle: "natural",
  responseLanguage: "auto",
  emailNotifications: true,
  productNotifications: true,
  securityNotifications: true,
  reduceMotion: false,
};

function StatusNote({ children }) {
  return <div className="mt-4 rounded-xl border border-border bg-background p-3 text-xs leading-5 text-muted-foreground">{children}</div>;
}

function PreferenceSelect({ label, value, onChange, options }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <select className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}
      </select>
    </label>
  );
}

function PreferenceToggle({ label, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-border bg-background p-3">
      <span><span className="block text-sm font-medium">{label}</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{description}</span></span>
      <input type="checkbox" className="mt-1 h-4 w-4 accent-indigo-500" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

export default function UserSettingsPage() {
  const { settings, updateSettings } = useTheme();
  const [active, setActive] = useState("general");
  let user = null;
  try { user = JSON.parse(sessionStorage.getItem("user") || "null"); } catch { user = null; }
  const prefs = { ...defaults, ...(settings.userPreferences || {}) };
  const groups = useMemo(() => [...new Set(sections.map((item) => item.group))], []);
  const updatePref = (key, value) => updateSettings({ userPreferences: { ...prefs, [key]: value } });
  const fieldClass = "mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary";
  const sectionTitle = sections.find((item) => item.id === active)?.label || "General";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-lg text-primary">⚙</div>
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Personal workspace</p><h1 className="text-base font-bold">My Settings</h1></div>
        </div>
        <Link to="/chat" className="rounded-xl border border-border px-4 py-2 text-sm hover:bg-background">← Back to Chat</Link>
      </header>

      <div className="mx-auto flex w-full max-w-[1800px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-72 shrink-0 overflow-y-auto border-r border-border bg-card p-4 md:block">
          <div className="mb-5 rounded-2xl border border-primary/20 bg-primary/5 p-4">
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-lg text-primary">✦</div>
            <p className="text-sm font-semibold">Personal settings</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Manage your own preferences without changing Master Admin policies.</p>
          </div>
          {groups.map((group) => <div key={group} className="mb-5">
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{group}</p>
            <nav aria-label={group} className="space-y-1">
              {sections.filter((item) => item.group === group).map((item) => <button key={item.id} type="button" onClick={() => setActive(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${active === item.id ? "border border-primary/20 bg-primary/10 font-semibold text-foreground shadow-sm" : "border border-transparent text-muted-foreground hover:bg-background hover:text-foreground"}`}>
                <span className="w-5 shrink-0 text-center text-primary" aria-hidden="true">{item.icon}</span><span className="min-w-0 flex-1 leading-5">{item.label}</span>
              </button>)}
            </nav>
          </div>)}
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-4xl">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">My account preferences</p>
              <h2 className="mt-1 text-2xl font-bold">{sectionTitle}</h2>
              <p className="mt-2 text-sm text-muted-foreground">Changes below are personal preferences. Master Admin permissions, shared provider credentials and platform security policies remain admin-controlled.</p>
            </div>

            <div className="mb-5 flex gap-2 overflow-x-auto pb-2 md:hidden">
              {sections.map((item) => <button key={item.id} type="button" onClick={() => setActive(item.id)} className={`shrink-0 rounded-lg border px-3 py-2 text-xs ${active === item.id ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"}`}>{item.label}</button>)}
            </div>

            {active === "general" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Account information</h3><p className="mt-1 text-sm text-muted-foreground">Your signed-in account details.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div><p className="text-xs text-muted-foreground">Name</p><p className="mt-1 text-sm font-medium">{user?.name || user?.fullName || "Not provided"}</p></div>
                <div><p className="text-xs text-muted-foreground">Email</p><p className="mt-1 text-sm font-medium">{user?.email || "Not provided"}</p></div>
              </div>
              <StatusNote>Account identity and role are managed by the platform. Personal settings cannot change your role or access permissions.</StatusNote>
            </section>}

            {active === "appearance" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Appearance & Design Studio</h3><p className="mt-1 text-sm text-muted-foreground">Choose how the application looks on your account.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <PreferenceSelect label="Color theme" value={settings.theme} onChange={(value) => updateSettings({ theme: value })} options={[["dark","Dark"],["light","Light"]]} />
                <PreferenceSelect label="Text size" value={settings.fontSize} onChange={(value) => updateSettings({ fontSize: value })} options={[["small","Small"],["medium","Medium"],["large","Large"]]} />
                <PreferenceSelect label="Interface density" value={settings.density} onChange={(value) => updateSettings({ density: value })} options={[["comfortable","Comfortable"],["compact","Compact"],["spacious","Spacious"]]} />
                <PreferenceSelect label="Personal interface language" value={settings.language} onChange={(value) => updateSettings({ language: value })} options={[["en","English"],["mr","मराठी"],["hi","हिन्दी"]]} />
              </div>
              <StatusNote>Theme, text size, density and language are applied to the shared interface settings provider and saved under your account-specific browser settings key.</StatusNote>
            </section>}

            {active === "ai" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">AI Configuration</h3><p className="mt-1 text-sm text-muted-foreground">Set your preferred response experience.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <PreferenceSelect label="Response style preference" value={prefs.responseStyle} onChange={(v) => updatePref("responseStyle", v)} options={[["balanced","Balanced"],["concise","Concise"],["detailed","Detailed"],["friendly","Friendly"]]} />
                <PreferenceSelect label="Answer detail preference" value={prefs.responseDetail} onChange={(v) => updatePref("responseDetail", v)} options={[["brief","Brief"],["standard","Standard"],["deep","In-depth"]]} />
                <PreferenceSelect label="Model profile" value={prefs.preferredModelProfile} onChange={(v) => updatePref("preferredModelProfile", v)} options={[["admin-managed","Use Master Admin approved profile"]]} />
              </div>
              <StatusNote>These are saved preferences only. Actual model/provider selection and credentials remain controlled by Master Admin; the chat runtime must be connected to these preferences before they affect generated responses.</StatusNote>
            </section>}

            {active === "voice" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Voice & Language</h3><p className="mt-1 text-sm text-muted-foreground">Save your preferred voice and response language.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <PreferenceToggle label="Voice responses" description="Preference for spoken AI replies; voice playback is not enabled by this setting alone." checked={prefs.voiceOutput} onChange={(v) => updatePref("voiceOutput", v)} />
                <PreferenceSelect label="Voice style preference" value={prefs.voiceStyle} onChange={(v) => updatePref("voiceStyle", v)} options={[["natural","Natural"],["futuristic","Futuristic"]]} />
                <PreferenceSelect label="Response language" value={prefs.responseLanguage} onChange={(v) => updatePref("responseLanguage", v)} options={[["auto","Automatic"],["en","English"],["mr","मराठी"],["hi","हिन्दी"]]} />
              </div>
              <StatusNote>These preferences are stored for your account. Voice input/output and response-language enforcement require connection to the chat/voice runtime.</StatusNote>
            </section>}

            {active === "security" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Security & Privacy</h3><p className="mt-1 text-sm text-muted-foreground">Review the controls that protect your account.</p>
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-border bg-background p-3"><p className="text-sm font-medium">Authentication & sessions</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Sign-in, token lifetime, session validation and account access are enforced by platform security policies.</p></div>
                <div className="rounded-xl border border-border bg-background p-3"><p className="text-sm font-medium">Data access</p><p className="mt-1 text-xs leading-5 text-muted-foreground">You cannot use personal settings to bypass role permissions or access another user's data.</p></div>
              </div>
              <StatusNote>Security policy changes are not exposed as personal switches. Contact the Master Admin through the platform request process for a policy change.</StatusNote>
            </section>}

            {active === "storage" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Data & Storage</h3><p className="mt-1 text-sm text-muted-foreground">Understand where your current preferences are stored.</p>
              <div className="mt-4 rounded-xl border border-border bg-background p-4"><p className="text-sm font-medium">Personal settings storage</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Preferences are stored in this browser's local storage using an account-specific key. They are not currently synchronized across browsers or devices.</p></div>
              <StatusNote>Chat-history retention, server-side data export and deletion controls are not yet connected here. No data is deleted by visiting this section.</StatusNote>
            </section>}

            {active === "notifications" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Notifications</h3><p className="mt-1 text-sm text-muted-foreground">Save notification preferences for future notification delivery integration.</p>
              <div className="mt-4 space-y-3">
                <PreferenceToggle label="Email notifications" description="Preference for account and activity email updates." checked={prefs.emailNotifications} onChange={(v) => updatePref("emailNotifications", v)} />
                <PreferenceToggle label="Product updates" description="Preference for product announcements and release notes." checked={prefs.productNotifications} onChange={(v) => updatePref("productNotifications", v)} />
                <PreferenceToggle label="Security notifications" description="Preference for security-related alerts." checked={prefs.securityNotifications} onChange={(v) => updatePref("securityNotifications", v)} />
              </div>
              <StatusNote>These values are saved preferences; they do not yet enable or suppress actual email, push or in-app delivery.</StatusNote>
            </section>}

            {active === "integrations" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Integrations & Resources</h3><p className="mt-1 text-sm text-muted-foreground">Use only tools and integrations approved for your account.</p>
              <div className="rounded-xl border border-border bg-background p-4"><p className="text-sm font-medium">Approved integrations</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Available tools, plugins, APIs and resources are assigned and managed by Master Admin. Personal settings cannot install, enable or grant access to an integration.</p></div>
              <StatusNote>Integration catalogue and per-user access status are not yet connected to this page.</StatusNote>
            </section>}

            {active === "automation" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Automation & Autonomy</h3><p className="mt-1 text-sm text-muted-foreground">Review how automation permissions are governed.</p>
              <div className="rounded-xl border border-border bg-background p-4"><p className="text-sm font-medium">Approval-required actions</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Installing, activating, enabling or deploying resources remains a Master Admin approval action. AI may prepare proposals but cannot grant itself permissions.</p></div>
              <StatusNote>Personal autonomy-level controls are intentionally not exposed until server-side permission checks and approval workflows are connected.</StatusNote>
            </section>}

            {active === "backup" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Backup & Recovery</h3><p className="mt-1 text-sm text-muted-foreground">Review backup and recovery availability.</p>
              <div className="rounded-xl border border-border bg-background p-4"><p className="text-sm font-medium">Account data backups</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Server-side backup schedules and restore points are controlled by platform administrators. This page does not currently create or restore server backups.</p></div>
              <StatusNote>Personal preference export/import and server recovery actions are not yet implemented here.</StatusNote>
            </section>}

            {active === "performance" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Performance</h3><p className="mt-1 text-sm text-muted-foreground">Save your preference for reduced interface motion.</p>
              <PreferenceToggle label="Reduce interface motion" description="Preference only; motion-sensitive styling still needs to be wired to the application-wide animation system." checked={prefs.reduceMotion} onChange={(v) => updatePref("reduceMotion", v)} />
              <StatusNote>AI compute limits, model resource allocation and server performance settings remain administrator-controlled.</StatusNote>
            </section>}

            {active === "history" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Configuration History</h3><p className="mt-1 text-sm text-muted-foreground">Your current personal preference state.</p>
              <div className="rounded-xl border border-border bg-background p-4"><p className="text-sm font-medium">Current saved preference groups</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Appearance preferences and personal preference values are saved locally for this browser account. A timestamped change log, rollback and administrator audit history are not yet implemented in this view.</p></div>
              <StatusNote>Master Admin audit logs remain separate and are not exposed through personal settings.</StatusNote>
            </section>}
          </div>
        </main>
      </div>
    </div>
  );
}
