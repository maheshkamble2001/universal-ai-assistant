import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingProgress from "../../../components/common/LoadingProgress";

const ACTIONS = [
  { key: "create", title: "Create tasks", description: "Allow Main AI to create a new task in a collection." },
  { key: "update", title: "Update tasks", description: "Allow Main AI to update existing tasks owned by you." },
  { key: "delete", title: "Archive tasks", description: "Allow Main AI to soft-archive tasks. This does not permanently delete task records." },
  { key: "generateStructure", title: "Generate collections", description: "Allow Main AI to generate all useful top-level Human Activity collections in one request. Child details are generated separately inside a selected collection." },
];

export default function TaskAIAutonomySettingsPage() {
  const [settings, setSettings] = useState({ enabled: false, actions: {} });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/task-collections/ai-autonomy/settings");
      const data = result?.data || {};
      setSettings({ enabled: data.enabled === true, actions: data.actions || {} });
    } catch (requestError) {
      setError(requestError.message || "Unable to load AI autonomy settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadSettings(); }, [loadSettings]);

  async function saveSettings(nextSettings) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/task-collections/ai-autonomy/settings", {
        method: "PATCH",
        body: nextSettings,
      });
      if (!result?.success) throw new Error(result?.message || "Unable to save settings.");
      const data = result.data || nextSettings;
      setSettings({ enabled: data.enabled === true, actions: data.actions || {} });
      setNotice("AI autonomy settings saved.");
    } catch (requestError) {
      setError(requestError.message || "Unable to save AI autonomy settings.");
    } finally {
      setSaving(false);
    }
  }

  function toggleAction(key, checked) {
    setSettings((current) => ({ ...current, actions: { ...current.actions, [key]: checked } }));
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title="AI Task & Collection Autonomy"
        description="Choose which task and collection actions Main AI may perform on your behalf. These controls apply to your signed-in account."
        actions={
          <button type="button" onClick={() => saveSettings(settings)} disabled={loading || saving}
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            {saving ? "Saving..." : "Save Settings"}
          </button>
        }
      />

      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-8">
          <LoadingProgress label="Loading AI autonomy settings" estimateSeconds={5} />
        </div>
      ) : (
        <div className="max-w-3xl space-y-5">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold text-foreground">Enable autonomous task and collection actions</h2>
                <p className="mt-1 text-sm text-muted-foreground">When disabled, Main AI can still suggest structures and tasks, but it cannot save changes autonomously.</p>
              </div>
              <input aria-label="Enable autonomous task actions" type="checkbox" checked={settings.enabled}
                onChange={(event) => setSettings((current) => ({ ...current, enabled: event.target.checked }))}
                className="mt-1 h-5 w-5 accent-primary" />
            </div>
            <div className="mt-4 rounded-xl bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
              Autonomy is deny-by-default. Collection and task ownership checks remain enforced automatically for your signed-in account.
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="mb-4">
              <h2 className="font-semibold text-foreground">Allowed actions</h2>
              <p className="mt-1 text-sm text-muted-foreground">Choose each action separately. All switches are off unless you enable them.</p>
            </div>
            <div className="divide-y divide-border">
              {ACTIONS.map((action) => (
                <label key={action.key} className="flex cursor-pointer items-start justify-between gap-4 py-4 first:pt-1 last:pb-1">
                  <span>
                    <span className="block text-sm font-medium text-foreground">{action.title}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{action.description}</span>
                  </span>
                  <input type="checkbox" checked={settings.actions?.[action.key] === true}
                    onChange={(event) => toggleAction(action.key, event.target.checked)}
                    disabled={!settings.enabled}
                    aria-label={action.title}
                    className="mt-1 h-5 w-5 shrink-0 accent-primary disabled:opacity-40" />
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5">
            <h2 className="text-sm font-semibold text-foreground">Important safety behavior</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Main AI uses your authenticated account identity; it cannot choose another user.</li>
              <li>No separate Roles & Permissions setup is needed for AI use in Human Activity Management.</li>
              <li>Task and collection deletion means archive, not permanent deletion.</li>
              <li>Bulk collection generation creates only top-level collections. Categories, variations, tasks, context, schedules and activity logs are generated later from the selected collection and its specific records.</li>
              <li>AI action attempts and outcomes are written to the audit log.</li>
            </ul>
          </section>
        </div>
      )}
    </AdminPageContainer>
  );
}
