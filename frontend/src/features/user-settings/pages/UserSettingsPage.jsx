import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import useTheme from "../../../hooks/useTheme";
import { apiRequest } from "../../../lib/apiClient";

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
  assistantName: "Aether",
  responseStyle: "balanced",
  responseDetail: "standard",
  preferredModelProfile: "admin-managed",
  preferredChatProfileId: "",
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

function AdminApprovalRequest({ category, settingLabel }) {
  const [requestedValue, setRequestedValue] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (requestedValue.trim().length < 2 || reason.trim().length < 5) {
      setStatus("Enter the requested change and a reason of at least 5 characters.");
      return;
    }
    setSubmitting(true);
    setStatus("Submitting request for Master Admin review…");
    try {
      const result = await apiRequest("/approvals", {
        method: "POST",
        body: {
          requestType: "USER_SETTINGS_CHANGE",
          target: {
            category,
            setting: settingLabel,
            currentValue: "Admin-managed; current policy value is not exposed in personal settings",
          },
          action: {
            type: "PERSONAL_SETTINGS_POLICY_CHANGE",
            requestedValue: requestedValue.trim(),
            reason: reason.trim(),
          },
          plan: {
            summary: "Review the user's requested settings or policy change.",
            steps: [
              "Review the current policy and requested value.",
              "Assess security, permissions and platform impact.",
              "Approve or reject the request with an explanation.",
            ],
            automaticExecution: false,
          },
          planVersion: 1,
          riskLevel: "MEDIUM",
          requiredPermissions: ["requests.review"],
          expiresInMinutes: 1440,
        },
      });
      setStatus(`Request submitted successfully. Reference: ${result?.data?.requestId || result?.data?.id || "available in My Requests"}`);
      setRequestedValue("");
      setReason("");
    } catch (error) {
      setStatus(error.message || "Unable to submit this request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
      <div>
        <p className="text-sm font-semibold">Request a Master Admin change</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">This submits a review request only. It does not change or enable any protected setting automatically.</p>
        <p className="text-xs text-muted-foreground">Do not include passwords, API keys, tokens or other secrets in this request.</p>
      </div>
      <label className="block text-sm font-medium">
        Requested change
        <input value={requestedValue} onChange={(event) => setRequestedValue(event.target.value)} maxLength={500} required className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" placeholder="Describe the value or access you need" />
      </label>
      <label className="block text-sm font-medium">
        Reason
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} minLength={5} required rows={3} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" placeholder="Why do you need this change?" />
      </label>
      <button type="submit" disabled={submitting} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{submitting ? "Submitting…" : "Submit for approval"}</button>
      {status && <p role="status" className="text-xs leading-5 text-muted-foreground">{status}</p>}
    </form>
  );
}

export default function UserSettingsPage() {
  const { settings, updateSettings } = useTheme("aether");
  const updateSettingsRef = useRef(updateSettings);
  updateSettingsRef.current = updateSettings;
  const localPreferencesRef = useRef(settings.userPreferences);
  localPreferencesRef.current = settings.userPreferences;
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSection = searchParams.get("section");
  const active = sections.some((item) => item.id === requestedSection) ? requestedSection : "general";
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [navQuery, setNavQuery] = useState("");
  const navSearchRef = useRef(null);
  const [syncStatus, setSyncStatus] = useState("Loading your saved preferences…");
  const [assistantNameDraft, setAssistantNameDraft] = useState("Aether");
  const [chatProfiles, setChatProfiles] = useState([]);
  const [chatProfilesLoading, setChatProfilesLoading] = useState(false);
  const [chatProfilesError, setChatProfilesError] = useState("");
  const [history, setHistory] = useState([]);
  const [approvalRequests, setApprovalRequests] = useState([]);
  const [historyStatus, setHistoryStatus] = useState("");
  const [backupStatus, setBackupStatus] = useState("");
  const [sessions, setSessions] = useState([]);
  const [securityStatus, setSecurityStatus] = useState("");
  const [dataStatus, setDataStatus] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadPreferences = async () => {
      try {
        const result = await apiRequest("/user-settings");
        if (cancelled) return;
        let savedPreferences = result?.data?.preferences || defaults;
        if (result?.data?.version === 0 && localPreferencesRef.current) {
          const legacyPreferences = Object.fromEntries(
            Object.entries(localPreferencesRef.current).filter(([key]) => Object.hasOwn(defaults, key))
          );
          if (Object.keys(legacyPreferences).length) {
            const migrated = await apiRequest("/user-settings", {
              method: "PATCH",
              body: { preferences: legacyPreferences },
            });
            savedPreferences = migrated?.data?.preferences || { ...savedPreferences, ...legacyPreferences };
          }
        }
        if (cancelled) return;
        updateSettingsRef.current({ userPreferences: savedPreferences });
        setAssistantNameDraft(savedPreferences.assistantName || "Aether");
        setSyncStatus("Personal preferences are synced with your account.");
      } catch {
        if (!cancelled) setSyncStatus("Server sync is unavailable. Changes remain local until the connection returns.");
      }
    };
    loadPreferences();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (active !== "ai") return undefined;
    let cancelled = false;
    setChatProfilesLoading(true);
    setChatProfilesError("");
    apiRequest("/ai/profiles")
      .then((result) => {
        if (!cancelled) setChatProfiles(Array.isArray(result?.data) ? result.data : []);
      })
      .catch((error) => {
        if (!cancelled) setChatProfilesError(error.message || "Unable to load AI profiles.");
      })
      .finally(() => {
        if (!cancelled) setChatProfilesLoading(false);
      });
    return () => { cancelled = true; };
  }, [active]);

  useEffect(() => {
    if (active !== "history") return undefined;
    let cancelled = false;
    setHistoryStatus("Loading configuration history…");
    apiRequest("/user-settings/history?limit=50")
      .then((result) => {
        if (!cancelled) {
          setHistory(Array.isArray(result?.data) ? result.data : []);
          setHistoryStatus("");
        }
      })
      .catch((error) => {
        if (!cancelled) setHistoryStatus(error.message || "Unable to load configuration history.");
      });
    return () => { cancelled = true; };
  }, [active]);

  useEffect(() => {
    if (active !== "history") return undefined;
    let cancelled = false;
    apiRequest("/approvals?limit=50")
      .then((result) => {
        if (!cancelled) setApprovalRequests(Array.isArray(result?.data) ? result.data : []);
      })
      .catch(() => {
        if (!cancelled) setApprovalRequests([]);
      });
    return () => { cancelled = true; };
  }, [active]);

  useEffect(() => {
    if (active !== "security") return undefined;
    let cancelled = false;
    setSecurityStatus("Loading active sessions…");
    apiRequest("/auth/sessions")
      .then((result) => {
        if (!cancelled) {
          setSessions(Array.isArray(result?.data) ? result.data : []);
          setSecurityStatus("");
        }
      })
      .catch((error) => {
        if (!cancelled) setSecurityStatus(error.message || "Unable to load sessions.");
      });
    return () => { cancelled = true; };
  }, [active]);
  let user = null;
  try { user = JSON.parse(sessionStorage.getItem("user") || "null"); } catch { user = null; }
  const prefs = { ...defaults, ...(settings.userPreferences || {}) };
  useEffect(() => {
    setAssistantNameDraft(prefs.assistantName || "Aether");
  }, [prefs.assistantName]);
  const groups = useMemo(() => [...new Set(sections.map((item) => item.group))], []);
  const normalizedNavQuery = navQuery.trim().toLowerCase();
  const filteredSections = useMemo(
    () => sections.filter((item) => !normalizedNavQuery || `${item.label} ${item.group}`.toLowerCase().includes(normalizedNavQuery)),
    [normalizedNavQuery],
  );
  const navigateSection = (sectionId) => {
    if (!sections.some((item) => item.id === sectionId)) return;
    setSearchParams({ section: sectionId });
    setNavQuery("");
  };
  const activeIndex = sections.findIndex((item) => item.id === active);
  const previousSection = sections[Math.max(0, activeIndex - 1)];
  const nextSection = sections[Math.min(sections.length - 1, activeIndex + 1)];
  const updatePref = async (key, value) => {
    const next = { ...prefs, [key]: value };
    updateSettings({ userPreferences: next });
    setSyncStatus("Saving preference…");
    try {
      await apiRequest("/user-settings", { method: "PATCH", body: { preferences: { [key]: value } } });
      setSyncStatus("Personal preferences are synced with your account.");
    } catch (error) {
      setSyncStatus(`Local change kept. Server sync failed: ${error.message}`);
    }
  };

  const revokeOtherSessions = async () => {
    setSecurityStatus("Revoking other sessions…");
    try {
      const result = await apiRequest("/auth/sessions/revoke-others", { method: "POST", body: {} });
      setSecurityStatus(`${result?.data?.revokedCount ?? 0} other session(s) revoked. Your current session remains active.`);
      const refreshed = await apiRequest("/auth/sessions");
      setSessions(Array.isArray(refreshed?.data) ? refreshed.data : []);
    } catch (error) {
      setSecurityStatus(error.message || "Unable to revoke other sessions.");
    }
  };

  const exportChatData = async () => {
    setDataStatus("Preparing your chat export…");
    try {
      const result = await apiRequest("/ai/conversations/export");
      const blob = new Blob([JSON.stringify(result?.data || {}, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "uaa-my-chat-data.json";
      anchor.click();
      URL.revokeObjectURL(url);
      setDataStatus("Your personal chat export was downloaded.");
    } catch (error) {
      setDataStatus(error.message || "Unable to export chat data.");
    }
  };

  const deleteChatHistory = async () => {
    if (deleteConfirmation !== "DELETE_MY_CHAT_HISTORY") return;
    setDataStatus("Deleting your chat history…");
    try {
      const result = await apiRequest("/ai/conversations", {
        method: "DELETE",
        body: { confirm: "DELETE_MY_CHAT_HISTORY" },
      });
      setDataStatus(`Deleted ${result?.data?.deletedConversationCount ?? 0} conversation(s). This action cannot be undone.`);
      setDeleteConfirmation("");
    } catch (error) {
      setDataStatus(error.message || "Unable to delete chat history.");
    }
  };

  const exportPersonalBackup = () => {
    const backup = {
      format: "uaa-personal-settings",
      version: 1,
      exportedAt: new Date().toISOString(),
      preferences: prefs,
      appearance: {
        theme: settings.theme,
        fontSize: settings.fontSize,
        density: settings.density,
        language: settings.language,
      },
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "uaa-personal-settings-backup.json";
    anchor.click();
    URL.revokeObjectURL(url);
    setBackupStatus("Personal settings backup exported.");
  };

  const importPersonalBackup = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 100 * 1024) {
      setBackupStatus("Backup file is too large. Maximum size is 100 KB.");
      return;
    }
    try {
      const backup = JSON.parse(await file.text());
      if (backup?.format !== "uaa-personal-settings" || backup?.version !== 1 ||
          !backup.preferences || typeof backup.preferences !== "object" || Array.isArray(backup.preferences)) {
        throw new Error("This is not a supported personal settings backup.");
      }
      const safePreferences = Object.fromEntries(
        Object.entries(backup.preferences).filter(([key]) => Object.hasOwn(defaults, key))
      );
      if (Object.keys(safePreferences).length) {
        const result = await apiRequest("/user-settings", { method: "PATCH", body: { preferences: safePreferences } });
        updateSettings({ userPreferences: result?.data?.preferences || { ...prefs, ...safePreferences } });
      }
      const appearance = backup.appearance || {};
      const safeAppearance = {};
      if (["dark", "light"].includes(appearance.theme)) safeAppearance.theme = appearance.theme;
      if (["small", "medium", "large"].includes(appearance.fontSize)) safeAppearance.fontSize = appearance.fontSize;
      if (["comfortable", "compact", "spacious"].includes(appearance.density)) safeAppearance.density = appearance.density;
      if (["en", "mr", "hi"].includes(appearance.language)) safeAppearance.language = appearance.language;
      if (Object.keys(safeAppearance).length) updateSettings(safeAppearance);
      setBackupStatus("Backup imported. Only supported personal preferences and appearance values were applied.");
      setSyncStatus("Personal preferences are synced with your account.");
    } catch (error) {
      setBackupStatus(error.message || "Unable to import this backup.");
    }
  };
  const sectionTitle = sections.find((item) => item.id === active)?.label || "General";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-lg text-primary">⚙</div>
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Personal workspace</p><h1 className="text-base font-bold">My Settings</h1></div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-muted-foreground sm:inline">Section {activeIndex + 1} of {sections.length}</span>
          <Link to="/chat" className="rounded-xl border border-primary/20 bg-primary/10 px-3 py-2 text-sm font-medium text-primary hover:bg-primary/15">✦ AI Assistant</Link>
          <Link to="/chat" className="hidden rounded-xl border border-border px-3 py-2 text-sm hover:bg-background sm:inline-flex">← Back to Chat</Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1800px]">
        <aside className={`sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 overflow-y-auto border-r border-border bg-card p-3 transition-[width] duration-200 md:block ${sidebarCollapsed ? "w-[76px]" : "w-72"}`}>
          <div className={`mb-4 rounded-2xl border border-primary/20 bg-primary/5 p-3 ${sidebarCollapsed ? "text-center" : ""}`}>
            <div className={`mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-lg text-primary ${sidebarCollapsed ? "mx-auto" : ""}`}>✦</div>
            {!sidebarCollapsed && <><p className="text-sm font-semibold">Personal settings</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Manage your preferences without changing Master Admin policies.</p></>}
            <button type="button" onClick={() => setSidebarCollapsed((value) => !value)} className="mt-2 rounded-lg border border-border px-2 py-1 text-[11px] text-muted-foreground hover:bg-background" aria-label={sidebarCollapsed ? "Expand settings navigation" : "Collapse settings navigation"} title={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}>{sidebarCollapsed ? "»" : "« Collapse"}</button>
          </div>
          {!sidebarCollapsed && <label className="mb-4 block">
            <span className="sr-only">Search settings navigation</span>
            <input ref={navSearchRef} type="search" value={navQuery} onChange={(event) => setNavQuery(event.target.value)} placeholder="Search settings…" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs outline-none focus:border-primary" />
          </label>}
          {sidebarCollapsed && <button type="button" onClick={() => setSidebarCollapsed(false)} className="mb-3 w-full rounded-lg border border-border px-2 py-2 text-xs text-muted-foreground" aria-label="Expand navigation to search">⌕</button>}
          {groups.filter((group) => filteredSections.some((item) => item.group === group)).map((group) => <div key={group} className="mb-4">
            {!sidebarCollapsed && <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{group}</p>}
            <nav aria-label={group} className="space-y-1">
              {filteredSections.filter((item) => item.group === group).map((item) => <button key={item.id} type="button" onClick={() => navigateSection(item.id)} title={sidebarCollapsed ? item.label : undefined} aria-current={active === item.id ? "page" : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${active === item.id ? "border border-primary/20 bg-primary/10 font-semibold text-foreground shadow-sm" : "border border-transparent text-muted-foreground hover:bg-background hover:text-foreground"} ${sidebarCollapsed ? "justify-center" : ""}`}>
                <span className="w-5 shrink-0 text-center text-primary" aria-hidden="true">{item.icon}</span>{!sidebarCollapsed && <span className="min-w-0 flex-1 leading-5">{item.label}</span>}
              </button>)}
            </nav>
          </div>)}
          {filteredSections.length === 0 && !sidebarCollapsed && <p className="px-3 py-4 text-xs text-muted-foreground">No matching settings found.</p>}
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-4xl">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">My account preferences</p>
              <h2 className="mt-1 text-2xl font-bold">{sectionTitle}</h2>
              <p className="mt-2 text-sm text-muted-foreground">Changes below are personal preferences. Master Admin permissions, shared provider credentials and platform security policies remain admin-controlled.</p>
            </div>

            <div className="mb-5 space-y-3 md:hidden">
              <label className="block text-xs font-medium">Jump to settings section
                <select value={active} onChange={(event) => navigateSection(event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-card px-3 py-3 text-sm text-foreground">
                  {groups.map((group) => <optgroup key={group} label={group}>{sections.filter((item) => item.group === group).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>)}
                </select>
              </label>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>{activeIndex + 1} / {sections.length} sections</span><span>Choose a section to navigate</span></div>
            </div>

            {active === "general" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Account information</h3><p className="mt-1 text-sm text-muted-foreground">Your signed-in account details.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div><p className="text-xs text-muted-foreground">Name</p><p className="mt-1 text-sm font-medium">{user?.name || user?.fullName || "Not provided"}</p></div>
                <div><p className="text-xs text-muted-foreground">Email</p><p className="mt-1 text-sm font-medium">{user?.email || "Not provided"}</p></div>
              </div>
              <StatusNote>Account identity and role are managed by the platform. Personal settings cannot change your role or access permissions.</StatusNote>
              <StatusNote>{syncStatus}</StatusNote>
            </section>}

            {active === "appearance" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Appearance & Design Studio</h3><p className="mt-1 text-sm text-muted-foreground">Choose how the application looks on your account.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <PreferenceSelect label="Color theme" value={settings.theme} onChange={(value) => updateSettings({ theme: value })} options={[["dark","Dark"],["light","Light"]]} />
                <PreferenceSelect label="Text size" value={settings.fontSize} onChange={(value) => updateSettings({ fontSize: value })} options={[["small","Small"],["medium","Medium"],["large","Large"]]} />
                <PreferenceSelect label="Interface density" value={settings.density} onChange={(value) => updateSettings({ density: value })} options={[["comfortable","Comfortable"],["compact","Compact"],["spacious","Spacious"]]} />
                <PreferenceSelect label="Personal interface language" value={settings.language} onChange={(value) => updateSettings({ language: value })} options={[["en","English"],["mr","मराठी"],["hi","हिन्दी"]]} />
              </div>
              <StatusNote>Theme, text size and density apply immediately and are saved in your account-specific browser settings. The language preference updates the document and translation setting; untranslated screens may still show English.</StatusNote>
            </section>}

            {active === "ai" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">AI Configuration</h3><p className="mt-1 text-sm text-muted-foreground">Personalize your assistant's display name and response experience.</p>
              <div className="mb-5 rounded-xl border border-primary/20 bg-primary/5 p-4">
                <label className="block text-sm font-medium" htmlFor="assistant-display-name">AI assistant display name</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input id="assistant-display-name" value={assistantNameDraft} onChange={(event) => setAssistantNameDraft(event.target.value)} maxLength={40} className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground" placeholder="Aether" />
                  <button type="button" onClick={() => updatePref("assistantName", assistantNameDraft.trim())} disabled={!assistantNameDraft.trim() || assistantNameDraft.trim().length > 40 || assistantNameDraft.trim() === prefs.assistantName} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">Save name</button>
                </div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">Default: Aether. This changes the assistant's display name for your account only; it does not change its memory, capabilities, AI provider or evolution history.</p>
                <p className="mt-3 text-sm font-medium">Core purpose</p>
                <p className="mt-1 text-sm text-muted-foreground">मानवाचे ज्ञान, कौशल्ये, क्षमता आणि विकास.</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">Support human learning, skill-building, capability development and personal growth according to each person's own goals.</p>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <PreferenceSelect label="Response style preference" value={prefs.responseStyle} onChange={(v) => updatePref("responseStyle", v)} options={[["balanced","Balanced"],["concise","Concise"],["detailed","Detailed"],["friendly","Friendly"]]} />
                <PreferenceSelect label="Answer detail preference" value={prefs.responseDetail} onChange={(v) => updatePref("responseDetail", v)} options={[["brief","Brief"],["standard","Standard"],["deep","In-depth"]]} />
                <PreferenceSelect label="Model profile policy" value={prefs.preferredModelProfile} onChange={(v) => updatePref("preferredModelProfile", v)} options={[["admin-managed","Use Master Admin approved profile"]]} />
                <PreferenceSelect label="Default AI profile for new chats" value={String(prefs.preferredChatProfileId || "")} onChange={(v) => updatePref("preferredChatProfileId", v)} options={[["","Default assistant"], ...chatProfiles.map((profile) => [String(profile.id), `${profile.name} — ${profile.provider_name}`])]} />
              </div>
              {chatProfilesLoading && <StatusNote>Loading your available AI profiles…</StatusNote>}
              {chatProfilesError && <StatusNote>{chatProfilesError}</StatusNote>}
              {!chatProfilesLoading && !chatProfilesError && chatProfiles.length === 0 && <StatusNote>No enabled AI profiles are available. New chats will use the default assistant profile.</StatusNote>}
              {chatProfiles.find((profile) => String(profile.id) === String(prefs.preferredChatProfileId || "")) && <StatusNote>Selected profile model: {chatProfiles.find((profile) => String(profile.id) === String(prefs.preferredChatProfileId || "")).model || "Managed by provider configuration"} · Provider: {chatProfiles.find((profile) => String(profile.id) === String(prefs.preferredChatProfileId || "")).provider_name || "Admin-managed"}.</StatusNote>}
              <StatusNote>{syncStatus} Provider credentials and available profiles remain controlled by Master Admin. The selected profile is used as the default for new chats; existing conversations keep their saved profile.</StatusNote>
            </section>}

            {active === "voice" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Voice & Language</h3><p className="mt-1 text-sm text-muted-foreground">Save your preferred voice and response language.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <PreferenceToggle label="Voice responses" description="Preference for spoken AI replies; voice playback is not enabled by this setting alone." checked={prefs.voiceOutput} onChange={(v) => updatePref("voiceOutput", v)} />
                <PreferenceSelect label="Voice style preference" value={prefs.voiceStyle} onChange={(v) => updatePref("voiceStyle", v)} options={[["natural","Natural"],["futuristic","Futuristic"]]} />
                <PreferenceSelect label="Response language" value={prefs.responseLanguage} onChange={(v) => updatePref("responseLanguage", v)} options={[["auto","Automatic"],["en","English"],["mr","मराठी"],["hi","हिन्दी"]]} />
              </div>
              <StatusNote>{syncStatus} Your preferred response language is used by chat when no explicit language is selected. Voice input and spoken playback still require a voice runtime integration.</StatusNote>
            </section>}

            {active === "security" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Security & Privacy</h3><p className="mt-1 text-sm text-muted-foreground">Review the controls that protect your account.</p>
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-border bg-background p-3"><p className="text-sm font-medium">Authentication & sessions</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Review your active sign-in sessions and revoke other sessions while keeping this device signed in.</p></div>
                <div className="mt-4 rounded-xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><p className="text-sm font-semibold">Sign-in methods</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Choose the identity providers you may want to connect to your Aether account. Provider linking becomes available after each service is configured.</p></div>
                    <span className="rounded-full border border-border px-2 py-1 text-[10px] font-semibold text-muted-foreground">Provider setup required</span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      { name: "Google", detail: "Google account" },
                      { name: "Microsoft", detail: "Outlook and work accounts" },
                      { name: "Apple", detail: "Apple ID" },
                      { name: "GitHub", detail: "Developer account" },
                      { name: "Facebook", detail: "Facebook account" },
                      { name: "LinkedIn", detail: "Professional account" },
                      { name: "Phone OTP", detail: "Mobile number verification" },
                      { name: "Email OTP", detail: "Passwordless email verification" },
                      { name: "Passkey", detail: "Device biometrics or security key" },
                    ].map((provider) => <div key={provider.name} className="flex items-center justify-between gap-2 rounded-lg border border-border/80 px-3 py-2.5">
                      <div className="min-w-0"><p className="text-xs font-semibold">{provider.name}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{provider.detail}</p></div>
                      <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[9px] font-medium text-muted-foreground">Not connected</span>
                    </div>)}
                  </div>
                  <p className="mt-3 text-[11px] leading-5 text-muted-foreground">These are setup placeholders only. No provider is connected or enabled by this screen yet.</p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3"><p className="text-sm font-medium">Data access</p><p className="mt-1 text-xs leading-5 text-muted-foreground">You cannot use personal settings to bypass role permissions or access another user's data.</p></div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-sm font-semibold">Active sessions</h4>
                <button type="button" onClick={revokeOtherSessions} disabled={!sessions.some((item) => !item.is_current)} className="rounded-xl border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">Revoke other sessions</button>
              </div>
              {securityStatus && <StatusNote>{securityStatus}</StatusNote>}
              <div className="mt-3 space-y-2">
                {sessions.map((session) => <div key={session.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background p-3">
                  <div><p className="text-xs font-medium">{session.is_current ? "This device (current session)" : "Signed-in session"}</p><p className="mt-1 text-[11px] text-muted-foreground">Started: {session.created_at} · Expires: {session.expires_at}</p></div>
                  {session.is_current && <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-1 text-[10px] font-semibold">Current</span>}
                </div>)}
                {!securityStatus && sessions.length === 0 && <StatusNote>No active sessions found.</StatusNote>}
              </div>
              <StatusNote>Security policy changes are not exposed as personal switches. Submit a request below for Master Admin review.</StatusNote>
              <AdminApprovalRequest category="SECURITY_PRIVACY" settingLabel="Security and privacy policy" />
            </section>}

            {active === "storage" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Data & Storage</h3><p className="mt-1 text-sm text-muted-foreground">Understand where your current preferences are stored.</p>
              <div className="mt-4 rounded-xl border border-border bg-background p-4"><p className="text-sm font-medium">Personal settings storage</p><p className="mt-1 text-xs leading-5 text-muted-foreground">AI, voice and notification preferences are stored with your authenticated account. Appearance preferences remain in this browser's account-specific storage.</p></div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" onClick={exportChatData} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Export my chat data</button>
              </div>
              <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
                <p className="text-sm font-semibold">Delete my chat history</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">This permanently deletes all conversations and messages belonging to your account. It does not delete other users' data or account settings.</p>
                <label className="mt-3 block text-xs font-medium">Type DELETE_MY_CHAT_HISTORY to confirm
                  <input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" autoComplete="off" />
                </label>
                <button type="button" onClick={deleteChatHistory} disabled={deleteConfirmation !== "DELETE_MY_CHAT_HISTORY"} className="mt-3 rounded-xl border border-red-500/30 px-4 py-2.5 text-sm font-semibold text-red-600 disabled:opacity-40">Permanently delete chat history</button>
              </div>
              {dataStatus && <StatusNote>{dataStatus}</StatusNote>}
              <StatusNote>Server-side chat exports include only your own conversations and user/assistant messages. They exclude credentials, permissions and other users' records.</StatusNote>
              <AdminApprovalRequest category="DATA_STORAGE" settingLabel="Data retention, export or deletion policy" />
            </section>}

            {active === "notifications" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Notifications</h3><p className="mt-1 text-sm text-muted-foreground">Save notification preferences for future notification delivery integration.</p>
              <div className="mt-4 space-y-3">
                <PreferenceToggle label="Email notifications" description="Preference for account and activity email updates." checked={prefs.emailNotifications} onChange={(v) => updatePref("emailNotifications", v)} />
                <PreferenceToggle label="Product updates" description="Preference for product announcements and release notes." checked={prefs.productNotifications} onChange={(v) => updatePref("productNotifications", v)} />
                <PreferenceToggle label="Security notifications" description="Preference for security-related alerts." checked={prefs.securityNotifications} onChange={(v) => updatePref("securityNotifications", v)} />
              </div>
              <StatusNote>{syncStatus} These values are stored on your account; actual email, push and in-app delivery still need a notification delivery integration.</StatusNote>
            </section>}

            {active === "integrations" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Integrations & Resources</h3><p className="mt-1 text-sm text-muted-foreground">Use only tools and integrations approved for your account.</p>
              <div className="rounded-xl border border-border bg-background p-4"><p className="text-sm font-medium">Approved integrations</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Available tools, plugins, APIs and resources are assigned and managed by Master Admin. Personal settings cannot install, enable or grant access to an integration.</p></div>
              <StatusNote>Integration catalogue and per-user access status are not yet connected to this page. Access requests are reviewed by Master Admin and never activate a resource automatically.</StatusNote>
              <AdminApprovalRequest category="INTEGRATIONS_RESOURCES" settingLabel="Approved integration or resource access" />
            </section>}

            {active === "automation" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Automation & Autonomy</h3><p className="mt-1 text-sm text-muted-foreground">Review how automation permissions are governed.</p>
              <div className="rounded-xl border border-border bg-background p-4"><p className="text-sm font-medium">Approval-required actions</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Installing, activating, enabling or deploying resources remains a Master Admin approval action. AI may prepare proposals but cannot grant itself permissions.</p></div>
              <div className="rounded-xl border border-border bg-background p-4">
                <p className="text-sm font-medium">Your AI task autonomy</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">You can independently choose whether Main AI may create, update or archive tasks in your own collections. These task-level preferences never grant additional role permissions.</p>
                <Link to="/settings/ai-autonomy" className="mt-3 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90">Configure AI task actions</Link>
              </div>
              <StatusNote>Installing, activating, enabling or deploying integrations and protected platform resources still requires Master Admin approval. Task autonomy does not bypass those platform safeguards.</StatusNote>
              <AdminApprovalRequest category="AUTOMATION_AUTONOMY" settingLabel="Protected platform automation or autonomy policy" />
            </section>}

            {active === "backup" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Backup & Recovery</h3><p className="mt-1 text-sm text-muted-foreground">Review backup and recovery availability.</p>
              <div className="rounded-xl border border-border bg-background p-4"><p className="text-sm font-medium">Account data backups</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Server-side backup schedules and restore points are controlled by platform administrators. This page does not currently create or restore server backups.</p></div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" onClick={exportPersonalBackup} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Export personal settings</button>
                <label className="cursor-pointer rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-background">
                  Import settings backup
                  <input type="file" accept="application/json,.json" className="sr-only" onChange={importPersonalBackup} />
                </label>
              </div>
              {backupStatus && <StatusNote>{backupStatus}</StatusNote>}
              <StatusNote>This backup contains only your personal preferences and appearance settings. It does not contain chat messages, credentials, permissions, integrations or server database data. Restore actions never overwrite Master Admin policies.</StatusNote>
              <AdminApprovalRequest category="BACKUP_RECOVERY" settingLabel="Server backup or recovery assistance" />
            </section>}

            {active === "performance" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Performance</h3><p className="mt-1 text-sm text-muted-foreground">Save your preference for reduced interface motion.</p>
              <PreferenceToggle label="Reduce interface motion" description="Reduces animation and transition motion across the application." checked={prefs.reduceMotion} onChange={(v) => updatePref("reduceMotion", v)} />
              <StatusNote>AI compute limits, model resource allocation and server performance settings remain administrator-controlled.</StatusNote>
            </section>}

            {active === "history" && <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">Configuration History</h3><p className="mt-1 text-sm text-muted-foreground">Your current personal preference state.</p>
              {historyStatus && <StatusNote>{historyStatus}</StatusNote>}
              {!historyStatus && history.length === 0 && <StatusNote>No personal preference changes have been recorded yet.</StatusNote>}
              <div className="space-y-3">
                {history.map((entry) => <div key={entry.version} className="rounded-xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">Configuration version {entry.version}</p>
                    <p className="text-xs text-muted-foreground">{entry.createdAt}</p>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Changed: {(entry.changedKeys || []).join(", ")}</p>
                  <details className="mt-3 text-xs">
                    <summary className="cursor-pointer font-medium">View preference snapshot</summary>
                    <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-card p-3 text-[11px]">{JSON.stringify(entry.currentPreferences, null, 2)}</pre>
                  </details>
                </div>)}
              </div>
              <div className="mt-6">
                <h3 className="mb-3 font-semibold">My Master Admin Requests</h3>
                {approvalRequests.length === 0
                  ? <StatusNote>No approval requests were found for this account.</StatusNote>
                  : <div className="space-y-3">{approvalRequests.map((request) => <div key={request.requestId || request.id} className="rounded-xl border border-border bg-background p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{request.requestType || "Settings request"}</p>
                      <span className="rounded-full border border-border px-2 py-1 text-[10px] font-semibold">{request.status || "UNKNOWN"}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{request.target?.setting || request.target?.category || "Protected setting"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Requested: {request.createdAt || "Date unavailable"}</p>
                    {request.decision?.reason && <p className="mt-2 text-xs leading-5 text-muted-foreground">Admin note: {request.decision.reason}</p>}
                  </div>)}</div>}
              </div>
              <StatusNote>This history tracks server-synced personal AI, voice and notification preferences. Browser-only appearance changes are stored locally and are not included in the server history.</StatusNote>
            </section>}
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
              <button type="button" onClick={() => navigateSection(previousSection.id)} disabled={activeIndex === 0} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-background disabled:cursor-not-allowed disabled:opacity-40">← Previous</button>
              <span className="text-xs text-muted-foreground">{activeIndex + 1} / {sections.length}</span>
              <button type="button" onClick={() => navigateSection(nextSection.id)} disabled={activeIndex === sections.length - 1} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">Next section →</button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
