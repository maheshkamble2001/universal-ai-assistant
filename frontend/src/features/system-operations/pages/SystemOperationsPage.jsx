import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

function formatBytes(bytes) {
  if (!Number.isFinite(Number(bytes))) return "Unavailable";
  const value = Number(bytes);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function Metric({ label, value, hint }) {
  return <article className="rounded-xl border border-border bg-card p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value ?? "—"}</p>{hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}</article>;
}

function DailyBars({ title, rows }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.total)));
  return <section className="rounded-xl border border-border bg-card p-5 shadow-sm"><h3 className="font-semibold text-foreground">{title}</h3>{rows.length === 0 ? <p className="mt-5 text-sm text-muted-foreground">No activity recorded in this period.</p> : <div className="mt-5 flex h-40 items-end gap-2 overflow-x-auto">{rows.map((row) => <div key={row.day} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><span className="text-[10px] font-semibold tabular-nums text-muted-foreground">{row.total}</span><div title={`${row.day}: ${row.total}`} className="w-full min-w-3 rounded-t-md bg-primary" style={{ height: `${Math.max(4, (Number(row.total) / max) * 100)}%` }} /><span className="max-w-full truncate text-[10px] text-muted-foreground">{row.day.slice(5)}</span></div>)}</div>}</section>;
}

export default function SystemOperationsPage() {
  const [monitoring, setMonitoring] = useState(null);
  const [report, setReport] = useState(null);
  const [backups, setBackups] = useState([]);
  const [days, setDays] = useState("7");
  const [loading, setLoading] = useState(true);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [monitoringResult, reportResult, backupsResult] = await Promise.all([
        apiRequest("/admin/system/monitoring"),
        apiRequest(`/admin/reports/usage?days=${days}`),
        apiRequest("/admin/backups"),
      ]);
      for (const result of [monitoringResult, reportResult, backupsResult]) {
        if (!result?.success) throw new Error(result?.message || "Unable to load system operations data.");
      }
      setMonitoring(monitoringResult.data);
      setReport(reportResult.data);
      setBackups(backupsResult.data || []);
    } catch (err) {
      setError(err.message || "Unable to load System Operations.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => { loadData(); }, [loadData]);

  const healthChecks = useMemo(() => {
    if (!monitoring) return [];
    return [
      { label: "API process", ok: monitoring.status === "operational", detail: monitoring.status },
      { label: "SQLite integrity", ok: monitoring.database?.integrity === "ok", detail: monitoring.database?.integrity || "Not available" },
      { label: "Database journal", ok: Boolean(monitoring.database?.journalMode), detail: monitoring.database?.journalMode || "Not available" },
    ];
  }, [monitoring]);

  async function createBackup() {
    if (!window.confirm("Create a point-in-time SQLite database backup now? This does not restore or modify live data.")) return;
    setCreatingBackup(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/admin/backups", { method: "POST" });
      if (!result?.success) throw new Error(result?.message || "Backup creation failed.");
      setNotice(`Backup created: ${result.data?.filename || "completed"}`);
      await loadData();
    } catch (err) {
      setError(err.message || "Backup creation failed.");
    } finally {
      setCreatingBackup(false);
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader title="System Monitoring, Backup & Reports" description="Review application health, runtime metrics, usage trends and create safe SQLite backups." actions={<button type="button" onClick={loadData} disabled={loading} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50">Refresh</button>} />
      {error && <ErrorState message={error} onRetry={loadData} />}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {loading ? <LoadingState message="Collecting system metrics..." /> : monitoring && report ? (
        <>
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-foreground">System health</h2><p className="mt-1 text-xs text-muted-foreground">Snapshot: {new Date(monitoring.checkedAt).toLocaleString()}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${healthChecks.every((item) => item.ok) ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{healthChecks.every((item) => item.ok) ? "Checks healthy" : "Review required"}</span></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">{healthChecks.map((item) => <div key={item.label} className="rounded-lg bg-muted p-3"><div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${item.ok ? "bg-emerald-500" : "bg-amber-500"}`} /><p className="text-sm font-semibold text-foreground">{item.label}</p></div><p className="mt-1 pl-4 text-xs text-muted-foreground">{item.detail}</p></div>)}</div>
          </section>

          <section><h2 className="mb-3 font-semibold text-foreground">Platform metrics</h2><div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
            <Metric label="Registered users" value={monitoring.counts.users} hint={`${monitoring.counts.activeUsers} active`} />
            <Metric label="Workspaces" value={monitoring.counts.workspaces} />
            <Metric label="Conversations" value={monitoring.counts.conversations} />
            <Metric label="Messages" value={monitoring.counts.messages} />
            <Metric label="Active sessions" value={monitoring.counts.activeSessions} />
            <Metric label="Enabled AI providers" value={monitoring.counts.enabledProviders} />
            <Metric label="Enabled AI models" value={monitoring.counts.enabledModels} />
            <Metric label="Database size" value={formatBytes(monitoring.database.fileBytes)} hint={`${monitoring.database.pageCount} pages · ${formatBytes(monitoring.database.pageSize)} each`} />
          </div></section>

          <section><h2 className="mb-3 font-semibold text-foreground">Runtime resources</h2><div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
            <Metric label="Node.js" value={monitoring.runtime.nodeVersion} />
            <Metric label="Platform" value={monitoring.runtime.platform} />
            <Metric label="Process uptime" value={`${Math.floor(monitoring.runtime.uptimeSeconds / 3600)}h ${Math.floor((monitoring.runtime.uptimeSeconds % 3600) / 60)}m`} />
            <Metric label="CPU cores" value={monitoring.runtime.cpuCount} />
            <Metric label="Heap used" value={formatBytes(monitoring.runtime.processMemory.heapUsedBytes)} hint={`of ${formatBytes(monitoring.runtime.processMemory.heapTotalBytes)} allocated`} />
            <Metric label="Process memory" value={formatBytes(monitoring.runtime.processMemory.rssBytes)} />
            <Metric label="Host memory free" value={formatBytes(monitoring.runtime.hostMemory.freeBytes)} hint={`of ${formatBytes(monitoring.runtime.hostMemory.totalBytes)} total`} />
            <Metric label="External memory" value={formatBytes(monitoring.runtime.processMemory.externalBytes)} />
          </div></section>

          <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-foreground">Usage reports</h2><p className="mt-1 text-sm text-muted-foreground">Activity aggregated from stored conversations and messages.</p></div><select value={days} onChange={(event) => setDays(event.target.value)} className="rounded-lg border border-border bg-card px-3 py-2 text-sm"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-4"><Metric label="Messages in period" value={report.totals.messagesInPeriod} /><Metric label="New conversations" value={report.totals.conversationsInPeriod} /><Metric label="Audit events" value={report.totals.auditEventsInPeriod} /><Metric label="Report window" value={`${report.periodDays} days`} /></div>
          </section>
          <div className="grid gap-4 xl:grid-cols-2"><DailyBars title="Daily messages" rows={report.dailyMessages} /><DailyBars title="Daily conversations" rows={report.dailyConversations} /></div>

          <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5"><div><h2 className="font-semibold text-foreground">Database backups</h2><p className="mt-1 text-sm text-muted-foreground">Encrypted storage is not claimed; backup files are protected by restrictive local filesystem permissions.</p></div><button type="button" onClick={createBackup} disabled={creatingBackup} className="rounded-lg bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">{creatingBackup ? "Creating backup..." : "Create backup now"}</button></div>
            {backups.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No backups found yet. Create the first backup to populate this list.</p> : <div className="overflow-x-auto"><table className="min-w-full divide-y divide-border text-left text-sm"><thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Backup file</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Size</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y divide-border">{backups.map((backup) => <tr key={backup.filename}><td className="px-4 py-3 font-mono text-xs text-foreground">{backup.filename}</td><td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{new Date(backup.createdAt).toLocaleString()}</td><td className="px-4 py-3 text-muted-foreground">{formatBytes(backup.sizeBytes)}</td><td className="px-4 py-3"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Completed</span></td></tr>)}</tbody></table></div>}
          </section>
          <p className="text-xs leading-5 text-muted-foreground">Operational note: metrics are point-in-time snapshots, not continuous monitoring. Backups are stored under backend/storage/admin-backups. POSIX permissions are requested, but Windows deployments must also restrict the folder using NTFS ACLs. Restore and automated off-site backup are intentionally not enabled in this step.</p>
        </>
      ) : null}
    </AdminPageContainer>
  );
}
