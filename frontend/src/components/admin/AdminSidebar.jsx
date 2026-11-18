import { NavLink, useNavigate } from "react-router-dom";
import { apiRequest } from "../../api/adminApi";

const navigationItems = [
  { label: "Overview", path: "/admin", icon: "◫", end: true },
  { label: "Users", path: "/admin/users", icon: "♙" },
  { label: "Roles & Permissions", path: "/admin/roles", icon: "♧" },
  { label: "Settings & Security", path: "/admin/security", icon: "⚿" },
  { label: "Monitoring & Reports", path: "/admin/system-operations", icon: "▤" },
  { label: "Workspaces", path: "/admin/workspaces", icon: "▦" },
  { label: "AI Providers", path: "/admin/ai-providers", icon: "✳" },
  { label: "AI Profiles", path: "/admin/ai-profiles", icon: "⚙" },
  { label: "AI Operations", path: "/admin/ai-operations", icon: "◉" },
  { label: "AI Evaluation", path: "/admin/ai-evaluation", icon: "▥" },
  { label: "Knowledge Management", path: "/admin/knowledge", icon: "▤" },
  { label: "Diagnostics", path: "/admin/diagnostics", icon: "⌕" },
  { label: "Approvals", path: "/admin/approvals", icon: "✓" },
  { label: "Features", path: "/admin/features", icon: "◇" },
  { label: "Requests", path: "/admin/requests", icon: "↗" },
  { label: "Audit Logs", path: "/admin/audit-logs", icon: "≡" },
];

export default function AdminSidebar({ mobileOpen = false, onClose }) {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await apiRequest("/auth/logout", {
        method: "POST",
      });
    } catch (error) {
      console.error("Logout API failed:", error);
    } finally {
      sessionStorage.removeItem("accessToken");
      sessionStorage.removeItem("user");

      onClose?.();

      navigate("/login", {
        replace: true,
      });
    }
  };
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 md:translate-x-0 ${
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="flex h-20 items-center gap-3 border-b border-slate-200 px-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm">
          AI
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold text-slate-900">
            Universal AI
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">Administration</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden"
          aria-label="Close navigation"
        >
          ✕
        </button>
      </div>

      <div className="px-4 pb-2 pt-6">
        <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {navigationItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            onClick={onClose}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg text-lg ${
                    isActive
                      ? "bg-indigo-100 text-indigo-700"
                      : "text-slate-500 group-hover:bg-white"
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>

                <span className="flex-1">{item.label}</span>

                {isActive && (
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 rounded-xl bg-slate-50 p-3">
          <p className="text-xs font-semibold text-slate-800">Master Admin</p>
          <p className="mt-1 text-xs text-slate-500">
            System management access
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
        >
          <span className="text-lg" aria-hidden="true">
            ↪
          </span>
          Logout
        </button>
      </div>
    </aside>
  );
}
