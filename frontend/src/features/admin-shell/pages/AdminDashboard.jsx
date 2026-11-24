import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminNotificationsPanel from "../../../components/admin/AdminNotificationsPanel";

const modules = [
  { title: "Users", description: "Review registered accounts and account status.", path: "/admin/users", icon: "♙", category: "Access" },
  { title: "Roles & Permissions", description: "Manage access permissions for non-protected roles.", path: "/admin/roles", icon: "♧", category: "Access" },
  { title: "Settings & Security", description: "Manage authentication protection and active sessions.", path: "/admin/security", icon: "⚿", category: "Security" },
  { title: "Monitoring & Reports", description: "Review system health, usage metrics and database backups.", path: "/admin/system-operations", icon: "▤", category: "Operations" },
  { title: "Workspaces", description: "Manage workspaces and memberships.", path: "/admin/workspaces", icon: "▦", category: "Access" },
  { title: "AI Providers", description: "Configure provider connections and credentials.", path: "/admin/ai-providers", icon: "✧", category: "AI platform" },
  { title: "AI Profiles", description: "Manage workspace AI profiles and model selection.", path: "/admin/ai-profiles", icon: "⚙", category: "AI platform" },
  { title: "AI Operations Center", description: "Monitor AI request health, provider/model traffic and latency.", path: "/admin/ai-operations", icon: "◉", category: "AI platform" },
  { title: "AI Evaluation & Benchmark", description: "Create test datasets and compare model responses and latency.", path: "/admin/ai-evaluation", icon: "▥", category: "AI platform" },
  { title: "Knowledge Management", description: "Ingest, version, review and publish trusted knowledge sources.", path: "/admin/knowledge", icon: "▤", category: "Knowledge" },
  { title: "Debugging & Diagnostics", description: "Inspect sanitized server failures and correlate requests across logs.", path: "/admin/diagnostics", icon: "⌕", category: "Operations" },
  { title: "Approvals", description: "Review proposed protected actions before execution.", path: "/admin/approvals", icon: "✓", category: "Governance" },
  { title: "Features", description: "Review platform feature controls.", path: "/admin/features", icon: "◇", category: "Governance" },
  { title: "Requests", description: "Review user requests and access needs.", path: "/admin/requests", icon: "↗", category: "Governance" },
  { title: "Audit Logs", description: "Inspect administrative activity records.", path: "/admin/audit-logs", icon: "≡", category: "Governance" },
];

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/admin/dashboard");
      if (!result?.success || !result.data) {
        throw new Error(result?.message || "Unable to load administrator session.");
      }
      setDashboard(result.data);
    } catch (err) {
      setError(err.message || "Unable to load administrator session.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8 pb-10">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Master administration</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Control center</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Manage platform access, AI configuration and approval workflows from one place.
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex w-fit items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
        >
          {loading ? "Refreshing..." : "Refresh overview"}
        </button>
      </section>

      {loading && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600" role="status">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
          Loading administrator session...
        </div>
      )}

      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div>
            <h2 className="text-sm font-semibold text-red-900">Dashboard unavailable</h2>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </div>
          <button type="button" onClick={loadDashboard} className="w-fit rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-800 hover:bg-red-100">
            Try again
          </button>
        </div>
      )}

      {dashboard && (
        <section className="overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1 text-xs font-semibold text-emerald-200">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Authenticated administrator session
              </div>
              <h2 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">Welcome to your control center</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100/80">
                Administrative actions remain protected by server-side authentication, Master Admin checks and permission validation.
              </p>
            </div>
            <div className="flex h-20 w-20 shrink-0 items-center justify-center self-start rounded-2xl border border-white/15 bg-white/10 text-4xl font-bold sm:self-center">
              U
            </div>
          </div>
        </section>
      )}

      <AdminNotificationsPanel />

      <section>
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Administration modules</h2>
            <p className="mt-1 text-sm text-slate-600">Open a module to review its current management tools.</p>
          </div>
          <span className="text-xs font-medium text-slate-500">{modules.length} modules</span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {modules.map((module) => (
            <Link
              key={module.path}
              to={module.path}
              className="group flex min-h-48 flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-xl text-indigo-700" aria-hidden="true">{module.icon}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">{module.category}</span>
              </div>
              <h3 className="mt-5 text-base font-semibold text-slate-900 group-hover:text-indigo-700">{module.title}</h3>
              <p className="mt-2 text-sm leading-5 text-slate-600">{module.description}</p>
              <span className="mt-auto pt-4 text-sm font-semibold text-indigo-700">Open module <span aria-hidden="true">→</span></span>
            </Link>
          ))}
        </div>
      </section>

      {dashboard && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">Session verification</h2>
              <p className="mt-1 text-sm text-slate-600">Identity details returned by the protected dashboard API.</p>
            </div>
            <span className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${dashboard.isMasterAdmin ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
              <span className={`h-2 w-2 rounded-full ${dashboard.isMasterAdmin ? "bg-emerald-500" : "bg-red-500"}`} />
              {dashboard.isMasterAdmin ? "Master Admin verified" : "Master Admin not verified"}
            </span>
          </div>
          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Administrator ID</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{dashboard.adminId ?? "—"}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Role ID</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{dashboard.roleId ?? "—"}</dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
}
