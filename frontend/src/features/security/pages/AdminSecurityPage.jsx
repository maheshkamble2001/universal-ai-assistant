import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

const settingLabels = {
  "security.login_attempt_limit": {
    title: "Login attempts",
    description: "Maximum failed login attempts from one client within the 15-minute rate-limit window.",
  },
  "security.registration_attempt_limit": {
    title: "Registration attempts",
    description: "Maximum registration requests from one client within the 15-minute rate-limit window.",
  },
  "notifications.retention_days": {
    title: "Read notification retention (days)",
    description: "Automatically delete read notifications older than this many days. Unread notifications are never removed by this policy.",
  },
};

export default function AdminSecurityPage() {
  const [settings, setSettings] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [revokingId, setRevokingId] = useState("");
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [settingsResult, sessionsResult] = await Promise.all([
        apiRequest("/admin/settings/security"),
        apiRequest("/admin/sessions"),
      ]);
      if (!settingsResult?.success || !sessionsResult?.success) {
        throw new Error("Unable to load security settings and active sessions.");
      }
      setSettings((settingsResult.data || []).map((item) => ({
        ...item,
        draftValue: String(item.setting_value),
      })));
      setSessions(sessionsResult.data || []);
    } catch (err) {
      setError(err.message || "Unable to load Security Center.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  function changeDraft(settingKey, value) {
    setSettings((current) => current.map((item) => (
      item.setting_key === settingKey ? { ...item, draftValue: value } : item
    )));
  }

  async function saveSetting(setting) {
    setSavingKey(setting.setting_key);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(
        `/admin/settings/security/${encodeURIComponent(setting.setting_key)}`,
        { method: "PATCH", body: { value: Number(setting.draftValue) } },
      );
      if (!result?.success) throw new Error(result?.message || "Unable to save security setting.");
      setNotice(result.message || "Security setting saved.");
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to save security setting.");
    } finally {
      setSavingKey("");
    }
  }

  async function revokeSession(session) {
    if (!window.confirm(`Revoke the session for ${session.email}?`)) return;
    setRevokingId(session.id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(
        `/admin/sessions/${encodeURIComponent(session.id)}/revoke`,
        { method: "PATCH" },
      );
      setNotice(result?.message || "Session revoked.");
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to revoke session.");
    } finally {
      setRevokingId("");
    }
  }

  async function revokeOtherSessions() {
    if (!window.confirm("Revoke every other active session? Your current administrator session will remain active.")) return;
    setRevokingOthers(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/admin/sessions/revoke-others", { method: "POST" });
      setNotice(result?.message || "Other sessions revoked.");
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to revoke other sessions.");
    } finally {
      setRevokingOthers(false);
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title="Admin Settings & Security Center"
        description="Manage supported authentication limits and review or revoke active sign-in sessions."
        actions={<button type="button" onClick={loadData} disabled={loading} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Refresh</button>}
      />
      {error && <ErrorState message={error} onRetry={loadData} />}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {loading ? <LoadingState message="Loading Security Center..." /> : (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="text-base font-semibold text-slate-900">Authentication protection</h2><p className="mt-1 text-sm text-slate-500">Changes are persisted and used by the login and registration rate limiters. Window duration remains 15 minutes.</p></div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Active controls</span>
            </div>
            <div className="mt-5 divide-y divide-slate-100">
              {settings.map((setting) => {
                const label = settingLabels[setting.setting_key] || { title: setting.setting_key, description: "" };
                const dirty = String(setting.setting_value) !== setting.draftValue;
                const minValue = 1;
                const maxValue = setting.setting_key === "notifications.retention_days" ? 3650 : 20;
                const validDraft = Number.isInteger(Number(setting.draftValue)) && Number(setting.draftValue) >= minValue && Number(setting.draftValue) <= maxValue;
                return <div key={setting.setting_key} className="flex flex-col gap-4 py-5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-2xl"><h3 className="text-sm font-semibold text-slate-900">{label.title}</h3><p className="mt-1 text-sm text-slate-500">{label.description}</p><p className="mt-1 font-mono text-xs text-slate-400">{setting.setting_key}</p></div>
                  <div className="flex items-center gap-2">
                    <input type="number" min={minValue} max={maxValue} step="1" value={setting.draftValue} onChange={(event) => changeDraft(setting.setting_key, event.target.value)} aria-label={label.title} className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
                    <button type="button" onClick={() => saveSetting(setting)} disabled={!dirty || savingKey === setting.setting_key || !validDraft} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40">{savingKey === setting.setting_key ? "Saving..." : "Save"}</button>
                  </div>
                </div>;
              })}
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="text-base font-semibold text-slate-900">Active sessions</h2><p className="mt-1 text-sm text-slate-500">Up to 100 most recent active sessions. Revocation takes effect on the next API request.</p></div>
              <button type="button" onClick={revokeOtherSessions} disabled={revokingOthers || sessions.every((session) => session.is_current)} className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40">{revokingOthers ? "Revoking..." : "Revoke all other sessions"}</button>
            </div>
            {sessions.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No active sessions found.</p> : <div className="overflow-x-auto"><table className="min-w-full divide-y divide-slate-200 text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr></thead><tbody className="divide-y divide-slate-100">{sessions.map((session) => <tr key={session.id}><td className="px-4 py-4"><p className="font-medium text-slate-900">{session.full_name}</p><p className="text-xs text-slate-500">{session.email}</p><p className="mt-1 font-mono text-[10px] text-slate-400">{session.id.slice(0, 8)}…</p></td><td className="whitespace-nowrap px-4 py-4 text-slate-600">{new Date(session.created_at).toLocaleString()}</td><td className="whitespace-nowrap px-4 py-4 text-slate-600">{new Date(session.expires_at).toLocaleString()}</td><td className="px-4 py-4">{session.is_current ? <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">Current session</span> : <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Active</span>}</td><td className="px-4 py-4">{session.is_current ? <span className="text-xs text-slate-400">Protected</span> : <button type="button" onClick={() => revokeSession(session)} disabled={revokingId === session.id} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{revokingId === session.id ? "Revoking..." : "Revoke"}</button>}</td></tr>)}</tbody></table></div>}
          </section>
          <p className="text-xs leading-5 text-slate-500">Security note: this screen never displays access tokens, password hashes, API keys or session secrets. The current administrator session cannot be revoked from this page.</p>
        </>
      )}
    </AdminPageContainer>
  );
}
