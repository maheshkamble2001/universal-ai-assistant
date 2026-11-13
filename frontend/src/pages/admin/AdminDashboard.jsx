
import { useEffect, useState } from "react";
import { apiRequest } from "../../api/adminApi";

const modules = [
  {
    title: "User Management",
    description: "Manage accounts and access permissions.",
    path: "/admin/users",
    icon: "♙",
    iconStyle: "from-blue-500/20 to-cyan-500/10 text-cyan-300",
  },
  {
    title: "Workspaces",
    description: "Manage user workspaces and memberships.",
    path: "/admin/workspaces",
    icon: "▦",
    iconStyle: "from-violet-500/20 to-purple-500/10 text-violet-300",
  },
  {
    title: "AI Providers",
    description: "Configure AI providers and models.",
    path: "/admin/ai-providers",
    icon: "✧",
    iconStyle: "from-fuchsia-500/20 to-pink-500/10 text-fuchsia-300",
  },
  {
    title: "Features",
    description: "Control available assistant features.",
    path: "/admin/features",
    icon: "◇",
    iconStyle: "from-emerald-500/20 to-teal-500/10 text-emerald-300",
  },
  {
    title: "Requests",
    description: "Review feature and access requests.",
    path: "/admin/requests",
    icon: "↗",
    iconStyle: "from-amber-500/20 to-orange-500/10 text-amber-300",
  },
  {
    title: "Audit Logs",
    description: "Review system activity and audit records.",
    path: "/admin/audit-logs",
    icon: "≡",
    iconStyle: "from-rose-500/20 to-red-500/10 text-rose-300",
  },
];

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        const result = await apiRequest("/admin/dashboard");

        if (!cancelled) {
          setDashboard(result.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-7 pb-8">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
            <p className="text-xs font-bold tracking-[0.22em] text-violet-300">
              SYSTEM OVERVIEW
            </p>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Admin Dashboard
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
            Manage your Universal AI Assistant platform from one central
            control center.
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-3 rounded-2xl border border-emerald-400/20 bg-slate-900/80 px-4 py-3 shadow-lg shadow-black/10">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>

          <div>
            <p className="text-sm font-semibold text-white">Master Admin</p>
            <p className="mt-0.5 text-xs text-emerald-300">
              Administrator access
            </p>
          </div>
        </div>
      </section>

      {/* Loading state */}
      {loading && (
        <div
          className="flex items-center gap-3 rounded-2xl border border-slate-700/70 bg-slate-900/70 p-5 text-sm text-slate-300"
          role="status"
        >
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-violet-400/30 border-t-violet-400" />
          Loading dashboard...
        </div>
      )}

      {/* Error state */}
      {error && (
        <div
          className="rounded-2xl border border-red-400/30 bg-red-950/30 p-5"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-400/10 text-lg text-red-300">
              !
            </span>

            <div>
              <strong className="text-sm font-semibold text-red-200">
                Unable to load dashboard
              </strong>
              <p className="mt-1 text-sm leading-6 text-red-300/90">
                {error}
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                Check your login session and ensure the backend is running.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Welcome banner */}
      {dashboard && (
        <section className="relative isolate overflow-hidden rounded-3xl border border-violet-300/20 bg-gradient-to-br from-[#25245a] via-[#29205b] to-[#111b35] p-6 shadow-xl shadow-violet-950/20 sm:p-8 lg:p-10">
          <div className="pointer-events-none absolute -right-16 -top-24 -z-10 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 right-1/3 -z-10 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />

          <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-200/20 bg-white/[0.07] px-3 py-1.5 text-[11px] font-bold tracking-[0.16em] text-violet-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                SECURE ADMIN SESSION
              </span>

              <h2 className="mt-5 text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
                Welcome to your control center
              </h2>

              <p className="mt-3 max-w-xl text-sm leading-7 text-indigo-100/80 sm:text-base">
                Your dashboard API connection is active. Manage users,
                workspaces, AI providers and platform features from here.
              </p>

              <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white">
                <span>System administration</span>
                <span aria-hidden="true" className="text-violet-300">
                  →
                </span>
              </div>
            </div>

            <div className="flex h-24 w-24 shrink-0 items-center justify-center self-start rounded-3xl border border-white/15 bg-white/[0.08] shadow-2xl shadow-black/10 sm:h-28 sm:w-28 sm:self-center">
              <span className="bg-gradient-to-br from-white via-violet-200 to-indigo-300 bg-clip-text text-6xl font-black text-transparent sm:text-7xl">
                U
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Module heading */}
      <section className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-violet-300">
            CONTROL CENTER
          </p>
          <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">
            Administration modules
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            Choose a module to manage your platform.
          </p>
        </div>

        <span className="w-fit rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-300">
          {modules.length} modules available
        </span>
      </section>

      {/* Module cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((module) => (
          <a
            className="group flex min-h-56 flex-col rounded-2xl border border-slate-700/70 bg-slate-900/75 p-5 shadow-lg shadow-black/5 transition duration-200 hover:-translate-y-1 hover:border-violet-400/50 hover:bg-slate-800/90 hover:shadow-xl hover:shadow-violet-950/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-400 sm:p-6"
            href={module.path}
            key={module.path}
          >
            <div className="flex items-start justify-between gap-4">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border border-white/5 bg-gradient-to-br ${module.iconStyle} text-2xl`}
                aria-hidden="true"
              >
                {module.icon}
              </div>

              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700/80 text-slate-400 transition group-hover:border-violet-400/30 group-hover:bg-violet-400/10 group-hover:text-violet-200">
                <span aria-hidden="true">↗</span>
              </span>
            </div>

            <h3 className="mt-5 text-base font-bold text-white transition group-hover:text-violet-200 sm:text-lg">
              {module.title}
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              {module.description}
            </p>

            <div className="mt-auto flex items-center gap-2 pt-5 text-sm font-semibold text-violet-300 transition group-hover:text-violet-200">
              <span>Open module</span>
              <span
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-1"
              >
                →
              </span>
            </div>
          </a>
        ))}
      </section>

      {/* Session information */}
      {dashboard && (
        <section className="overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-900/70 shadow-lg shadow-black/5">
          <div className="border-b border-slate-700/70 px-5 py-5 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-400/10 text-lg text-violet-300">
                ◈
              </div>

              <div>
                <h2 className="font-bold text-white">Session information</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Current administrator session details
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 divide-y divide-slate-700/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="flex items-center justify-between gap-4 px-5 py-5 sm:block sm:px-6">
              <span className="text-sm text-slate-400">Admin user ID</span>
              <strong className="rounded-lg bg-slate-800 px-3 py-1.5 text-sm font-semibold tabular-nums text-white">
                {dashboard.adminId}
              </strong>
            </div>

            <div className="flex items-center justify-between gap-4 px-5 py-5 sm:block sm:px-6">
              <span className="text-sm text-slate-400">Role ID</span>
              <strong className="rounded-lg bg-slate-800 px-3 py-1.5 text-sm font-semibold tabular-nums text-white">
                {dashboard.roleId}
              </strong>
            </div>

            <div className="flex items-center justify-between gap-4 px-5 py-5 sm:block sm:px-6">
              <span className="text-sm text-slate-400">
                Master Admin status
              </span>
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
                  dashboard.isMasterAdmin
                    ? "border border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                    : "border border-red-400/20 bg-red-400/10 text-red-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    dashboard.isMasterAdmin
                      ? "bg-emerald-400"
                      : "bg-red-400"
                  }`}
                />
                {dashboard.isMasterAdmin ? "Verified" : "Not verified"}
              </span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
