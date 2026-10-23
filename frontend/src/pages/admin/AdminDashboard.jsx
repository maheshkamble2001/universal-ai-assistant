import { useEffect, useState } from "react";
import { apiRequest } from "../../api/adminApi";

const modules = [
  {
    title: "User Management",
    description: "Manage accounts and access permissions.",
    path: "/admin/users",
    icon: "♙",
  },
  {
    title: "Workspaces",
    description: "Manage user workspaces and memberships.",
    path: "/admin/workspaces",
    icon: "▦",
  },
  {
    title: "AI Providers",
    description: "Configure AI providers and models.",
    path: "/admin/ai-providers",
    icon: "✧",
  },
  {
    title: "Features",
    description: "Control available assistant features.",
    path: "/admin/features",
    icon: "◇",
  },
  {
    title: "Requests",
    description: "Review feature and access requests.",
    path: "/admin/requests",
    icon: "↗",
  },
  {
    title: "Audit Logs",
    description: "Review system activity and audit records.",
    path: "/admin/audit-logs",
    icon: "≡",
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
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">SYSTEM OVERVIEW</p>
          <h1>Admin Dashboard</h1>
          <p className="page-description">
            Manage your Universal AI Assistant platform.
          </p>
        </div>

        <div className="admin-badge">
          <span className="status-dot" />
          Master Admin
        </div>
      </section>

      {loading && <p className="info-message">Loading dashboard...</p>}

      {error && (
        <div className="error-message" role="alert">
          <strong>Unable to load dashboard</strong>
          <p>{error}</p>
          <p>
            Check your login session and ensure the backend is running.
          </p>
        </div>
      )}

      {dashboard && (
        <section className="welcome-panel">
          <div>
            <span className="welcome-label">SECURE ADMIN SESSION</span>
            <h2>Welcome to your control center</h2>
            <p>
              Your dashboard API connection is active. You can access the
              available administration modules below.
            </p>
          </div>

          <div className="welcome-mark">U</div>
        </section>
      )}

      <section className="section-heading">
        <div>
          <h2>Administration modules</h2>
          <p>Choose a module to continue.</p>
        </div>
      </section>

      <section className="module-grid">
        {modules.map((module) => (
          <a className="module-card" href={module.path} key={module.path}>
            <div className="module-icon">{module.icon}</div>
            <h3>{module.title}</h3>
            <p>{module.description}</p>
            <span className="module-open">Open module →</span>
          </a>
        ))}
      </section>

      {dashboard && (
        <section className="session-panel">
          <h2>Session information</h2>
          <div className="session-row">
            <span>Admin user ID</span>
            <strong>{dashboard.adminId}</strong>
          </div>
          <div className="session-row">
            <span>Role ID</span>
            <strong>{dashboard.roleId}</strong>
          </div>
          <div className="session-row">
            <span>Master Admin status</span>
            <strong>
              {dashboard.isMasterAdmin ? "Verified" : "Not verified"}
            </strong>
          </div>
        </section>
      )}
    </>
  );
}