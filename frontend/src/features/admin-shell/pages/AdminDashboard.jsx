import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Gauge,
  KeyRound,
  Network,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
} from "lucide-react";
import { apiRequest } from "../../../lib/apiClient";
import AdminNotificationsPanel from "../../../components/admin/AdminNotificationsPanel";
import LoadingProgress from "../../../components/common/LoadingProgress";

const modules = [
  { title: "Project Workflow Management", description: "Review platform workflow ownership, dependencies and affected areas.", path: "/admin/workflow-management", icon: Workflow, category: "Workflow governance", accent: "emerald" },
  { title: "Task Management", description: "Review Aether tasks, task context, assignments and lifecycle.", path: "/admin/human-activity/tasks", icon: Workflow, category: "Workflow governance", accent: "emerald" },
  { title: "Resource Collection Requests", description: "Collect missing providers, models, tools and other task resources.", path: "/admin/human-activity/resource-collection", icon: ClipboardCheck, category: "Workflow governance", accent: "green" },
  { title: "Task Collections", description: "Organize tasks by management area and work context.", path: "/admin/human-activity", icon: Network, category: "Workflow governance", accent: "emerald" },
  { title: "AI Task Generation", description: "Manage task understanding, analysis and AI-generated task plans.", path: "/admin/human-activity/task-ai/generation", icon: Sparkles, category: "Workflow governance", accent: "green" },
  { title: "Execution Prompt Management", description: "Manage the prompts and instructions used by task execution.", path: "/admin/human-activity/task-ai/prompts", icon: BookOpen, category: "Workflow governance", accent: "emerald" },
  { title: "AI Task Execution", description: "Manage execution plans, resource resolution and task execution.", path: "/admin/human-activity/task-ai/execution", icon: BrainCircuit, category: "Workflow governance", accent: "emerald" },
  { title: "Execution History", description: "Inspect previous task runs, outcomes and failures.", path: "/admin/human-activity/task-ai/history", icon: Activity, category: "Workflow governance", accent: "green" },
  { title: "Provider Management", description: "Configure AI providers, credentials and availability.", path: "/admin/provider-management", icon: BrainCircuit, category: "AI systems", accent: "emerald" },
  { title: "Models", description: "Manage provider models and their task assignments.", path: "/admin/provider-management/models", icon: Settings2, category: "AI systems", accent: "green" },
  { title: "AI Profiles", description: "Configure the Aether assistant profiles and default behavior.", path: "/admin/ai-profiles", icon: Sparkles, category: "AI systems", accent: "emerald" },
  { title: "AI Operations Center", description: "Monitor AI traffic, provider health, latency and usage.", path: "/admin/ai-operations", icon: Gauge, category: "AI systems", accent: "emerald" },
  { title: "AI Evaluation", description: "Evaluate response quality, model performance and reliability.", path: "/admin/ai-evaluation", icon: ClipboardCheck, category: "AI systems", accent: "green" },
  { title: "Human Activity & Classifications", description: "Manage professions, roles, skills, goals and work classifications.", path: "/admin/human-activity/classifications", icon: Users, category: "Human activity", accent: "emerald" },
  { title: "Resource Catalog", description: "Manage tools, utilities, APIs, environments and other capabilities.", path: "/admin/human-activity/resource", icon: Network, category: "Resources", accent: "green" },
  { title: "Knowledge Management", description: "Manage trusted knowledge, sources and learning materials.", path: "/admin/knowledge", icon: BookOpen, category: "Knowledge & data", accent: "green" },
  { title: "Users & Access", description: "Manage user accounts, roles, permissions and workspaces.", path: "/admin/users", icon: Users, category: "People & access", accent: "emerald" },
  { title: "Security Management", description: "Manage platform security, encryption and access protection.", path: "/admin/security", icon: ShieldCheck, category: "Security", accent: "emerald" },
  { title: "Approvals & Requests", description: "Review administrative approvals and protected requests.", path: "/admin/approvals", icon: ClipboardCheck, category: "Governance", accent: "green" },
  { title: "Audit Logs", description: "Review administrative and system activity records.", path: "/admin/audit-logs", icon: Database, category: "Governance", accent: "emerald" },
  { title: "Diagnostics", description: "Inspect application health, errors and execution diagnostics.", path: "/admin/diagnostics", icon: Activity, category: "Operations", accent: "green" },
  { title: "System Monitoring", description: "Review infrastructure, runtime and platform health.", path: "/admin/system-operations", icon: Gauge, category: "Operations", accent: "emerald" },
];

const quickActions = [
  { title: "Manage tasks", description: "Task lifecycle and assignments", path: "/admin/human-activity/tasks", icon: Workflow },
  { title: "Collect resources", description: "Admin resource requests", path: "/admin/human-activity/resource-collection", icon: ClipboardCheck },
  { title: "Configure AI providers", description: "Providers and models", path: "/admin/provider-management", icon: BrainCircuit },
  { title: "Monitor AI execution", description: "Runs, health and results", path: "/admin/ai-operations", icon: Gauge },
];

const accentClasses = {
  emerald: "border-emerald-400/20 bg-emerald-400/10 text-emerald-500 group-hover:border-emerald-300/40",
  green: "border-green-400/20 bg-green-400/10 text-green-500 group-hover:border-green-300/40",
};

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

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

  const filteredModules = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return modules;
    return modules.filter((module) =>
      [module.title, module.description, module.category].some((value) =>
        value.toLowerCase().includes(query)
      )
    );
  }, [search]);

  return (
    <div className="relative mx-auto w-full max-w-[1600px] space-y-8 pb-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/3 top-56 h-64 w-64 rounded-full bg-green-500/[0.06] blur-3xl" />

      <section className="relative overflow-hidden rounded-[1.75rem] border border-emerald-300/20 bg-[radial-gradient(ellipse_at_85%_15%,rgba(34,197,94,0.18),transparent_34%),radial-gradient(ellipse_at_10%_100%,rgba(16,185,129,0.2),transparent_42%),linear-gradient(125deg,#071b13_0%,#0d2b1d_52%,#10251c_100%)] p-6 text-white shadow-[0_24px_80px_rgba(15,23,42,0.22)] sm:p-8 lg:p-10">
        <div aria-hidden="true" className="absolute -right-8 -top-12 h-64 w-64 rounded-full border border-white/[0.07]" />
        <div aria-hidden="true" className="absolute -right-1 top-5 h-48 w-48 rounded-full border border-green-200/[0.08]" />
        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-green-200/20 bg-green-200/[0.08] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-green-100">
              <Sparkles className="h-3.5 w-3.5" /> Master Admin · Governance
            </div>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-[2.7rem]">
              Your platform, <span className="bg-gradient-to-r from-emerald-300 via-green-200 to-emerald-200 bg-clip-text text-transparent">under control.</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
              A unified command center for access, AI infrastructure, trusted knowledge and platform governance.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-medium text-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.9)]" />
                {dashboard?.isMasterAdmin ? "Master Admin verified" : loading ? "Verifying session" : "Session status"}
              </span>
              <span className="text-xs text-slate-400">Protected administration workspace</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden h-20 w-20 items-center justify-center rounded-3xl border border-white/10 bg-white/[0.06] shadow-inner shadow-white/5 sm:flex">
              <ShieldCheck className="h-14 w-14 text-emerald-200" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.08] px-4 py-3 text-sm font-semibold text-white backdrop-blur transition hover:border-green-200/40 hover:bg-white/[0.13] disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Refreshing..." : "Refresh status"}
            </button>
          </div>
        </div>
        {loading && <div className="relative mt-6 max-w-md rounded-xl border border-white/10 bg-white/[0.06] p-4"><LoadingProgress label="Loading administration dashboard" estimateSeconds={6} tone="dark" /></div>}
        <div className="relative mt-8 grid grid-cols-1 gap-3 border-t border-white/10 pt-6 sm:grid-cols-3">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.045] p-4">
            <p className="text-xs text-slate-400">Management modules</p>
            <p className="mt-1 text-2xl font-semibold text-white">{modules.length}<span className="ml-2 text-xs font-medium text-green-200">available</span></p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.045] p-4">
            <p className="text-xs text-slate-400">Administrator identity</p>
            <p className="mt-1 text-2xl font-semibold text-white">{dashboard?.adminId ?? "—"}</p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.045] p-4">
            <p className="text-xs text-slate-400">Access verification</p>
            <p className="mt-1 flex items-center gap-2 text-base font-semibold text-white">
              {dashboard?.isMasterAdmin ? <CheckCircle2 className="h-5 w-5 text-emerald-300" /> : <ShieldCheck className="h-5 w-5 text-slate-400" />}
              {dashboard?.isMasterAdmin ? "Verified" : loading ? "Checking..." : "Not verified"}
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex flex-col gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div>
            <h2 className="text-sm font-semibold text-destructive">Dashboard status unavailable</h2>
            <p className="mt-1 text-sm text-destructive/80">{error}</p>
          </div>
          <button type="button" onClick={loadDashboard} className="w-fit rounded-lg border border-destructive/30 px-3 py-2 text-sm font-semibold text-destructive transition hover:bg-destructive/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Try again</button>
        </div>
      )}

      <section className="relative">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">Launchpad</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Quick actions</h2>
            <p className="mt-1 text-sm text-muted-foreground">Jump directly into frequently used control areas.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link key={action.path} to={action.path} className="group flex items-center gap-4 rounded-2xl border border-border bg-card/80 p-4 shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-emerald-400/40 hover:shadow-lg hover:shadow-emerald-950/10">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-500"><Icon className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground">{action.title}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{action.description}</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-emerald-400" />
              </Link>
            );
          })}
        </div>
      </section>

      <AdminNotificationsPanel />

      <section className="relative">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-green-500">Platform architecture</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Administration modules</h2>
            <p className="mt-1 text-sm text-muted-foreground">Explore and manage each part of your AI platform.</p>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search modules..."
              aria-label="Search administration modules"
              className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/20"
            />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredModules.map((module) => {
            const Icon = module.icon;
            return (
              <Link
                key={module.path}
                to={module.path}
                className="group rounded-2xl border border-border bg-card/80 p-5 shadow-sm backdrop-blur transition duration-200 hover:-translate-y-1 hover:border-emerald-400/40 hover:shadow-xl hover:shadow-emerald-950/[0.08]"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl border transition ${accentClasses[module.accent]}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full border border-border bg-background/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{module.category}</span>
                </div>
                <h3 className="mt-5 text-base font-semibold text-foreground transition group-hover:text-emerald-400">{module.title}</h3>
                <p className="mt-2 min-h-10 text-sm leading-6 text-muted-foreground">{module.description}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-emerald-500">
                  Open module <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
        {filteredModules.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 px-5 py-12 text-center">
            <Search className="mx-auto h-7 w-7 text-muted-foreground" />
            <p className="mt-3 text-sm font-semibold text-foreground">No matching modules</p>
            <p className="mt-1 text-xs text-muted-foreground">Try another module name or category.</p>
          </div>
        )}
      </section>

      {dashboard && (
        <section className="relative overflow-hidden rounded-2xl border border-border bg-card/80 p-5 shadow-sm backdrop-blur sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-400">Security checkpoint</p>
              <h2 className="mt-1 text-lg font-semibold text-foreground">Administrator session</h2>
              <p className="mt-1 text-sm text-muted-foreground">Identity details returned by the protected dashboard API.</p>
            </div>
            <span className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${dashboard.isMasterAdmin ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-500" : "border-rose-400/20 bg-rose-400/10 text-rose-500"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${dashboard.isMasterAdmin ? "bg-emerald-400" : "bg-rose-400"}`} />
              {dashboard.isMasterAdmin ? "Master Admin verified" : "Master Admin not verified"}
            </span>
          </div>
          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-background/70 p-4">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Administrator ID</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{dashboard.adminId ?? "—"}</dd>
            </div>
            <div className="rounded-xl border border-border bg-background/70 p-4">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Role ID</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{dashboard.roleId ?? "—"}</dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
}
