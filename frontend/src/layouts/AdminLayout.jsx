
import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import AdminSidebar from "../components/admin/AdminSidebar";

const pageTitles = {
  "/admin": "Overview",
  "/admin/users": "User Management",
  "/admin/roles": "Roles & Permissions",
  "/admin/security": "Settings & Security",
  "/admin/system-operations": "Monitoring & Reports",
  "/admin/workspaces": "Workspace Management",
  "/admin/ai-providers": "AI Providers",
  "/admin/ai-profiles": "AI Profiles",
  "/admin/ai-operations": "AI Operations Center",
  "/admin/ai-evaluation": "AI Evaluation & Benchmark",
  "/admin/knowledge": "Knowledge Management",
  "/admin/diagnostics": "Debugging & Diagnostics",
  "/admin/approvals": "Approval Center",
  "/admin/features": "Feature Management",
  "/admin/requests": "Requests",
  "/admin/audit-logs": "Audit Logs",
};

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const pageTitle = pageTitles[location.pathname] || "Administration";

  function closeMobileMenu() {
    setMobileOpen(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {mobileOpen && (
        <button
          type="button"
          onClick={closeMobileMenu}
          className="fixed inset-0 z-40 bg-slate-950/40 md:hidden"
          aria-label="Close navigation menu"
        />
      )}

      <AdminSidebar
        mobileOpen={mobileOpen}
        onClose={closeMobileMenu}
      />

      <div className="min-h-screen md:ml-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 md:hidden"
              aria-label="Open navigation menu"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800">
                {pageTitle}
              </p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Universal AI Assistant
              </p>
            </div>
          </div>

          <div className="ml-3 flex shrink-0 items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-800">
                Master Admin
              </p>
              <p className="text-xs text-slate-500">
                Administrator
              </p>
            </div>

            <div
              className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700"
              aria-label="Master Admin profile"
              title="Master Admin"
            >
              A
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
