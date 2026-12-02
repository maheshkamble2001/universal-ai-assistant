import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

const providers = [
  { id: "neon", name: "Neon PostgreSQL", type: "Managed PostgreSQL", endpoint: "/database-providers/neon/health" },
  { id: "prisma-postgres", name: "Prisma Postgres", type: "Managed PostgreSQL", endpoint: "/database-providers/prisma-postgres/health" },
  { id: "aiven-postgres", name: "Aiven PostgreSQL", type: "Managed PostgreSQL", endpoint: "/database-providers/aiven-postgres/health" },
  { id: "supabase-postgres", name: "Supabase PostgreSQL", type: "Managed PostgreSQL", endpoint: "/database-providers/supabase-postgres/health" },
];

const sections = {
  "/admin/databases": {
    title: "Database Overview",
    description: "A central view of configured database providers, connection health, storage visibility and migration readiness.",
  },
  "/admin/databases/inventory": {
    title: "Database Inventory",
    description: "Review the primary application database and each separately configured external database provider.",
  },
  "/admin/databases/storage": {
    title: "Storage & Usage",
    description: "Inspect database capacity and consumption. Values are shown only when a provider supplies verified storage metrics.",
  },
  "/admin/databases/performance": {
    title: "Database Performance",
    description: "Review live connection health, measured latency and database server information.",
  },
  "/admin/databases/migration": {
    title: "Data Migration",
    description: "Prepare controlled database-to-database migration with source and destination review before any data is moved.",
  },
  "/admin/databases/migration-history": {
    title: "Migration History",
    description: "Review migration runs, validation outcomes and audit history. No migration runs are recorded by this phase.",
  },
};

function StatusPill({ status }) {
  const styles = {
    CONNECTED: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
    PRIMARY: "bg-sky-500/10 text-sky-600 dark:text-sky-300",
    NOT_CONFIGURED: "bg-muted text-muted-foreground",
    NOT_REACHABLE: "bg-rose-500/10 text-rose-600 dark:text-rose-300",
    ACCESS_DENIED: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
    ERROR: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
  };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status] || styles.ERROR}`}>{status.replaceAll("_", " ")}</span>;
}

function Metric({ label, value, hint }) {
  return <article className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value}</p>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</article>;
}

function InfoPanel({ title, children }) {
  return <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm"><h2 className="font-semibold text-foreground">{title}</h2><div className="mt-2 text-sm leading-6 text-muted-foreground">{children}</div></section>;
}

export default function DatabaseManagementPage() {
  const location = useLocation();
  const section = sections[location.pathname] || sections["/admin/databases"];
  const [health, setHealth] = useState([]);
  const [storage, setStorage] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.all(providers.map(async (provider) => {
      try {
        const result = await apiRequest(provider.endpoint);
        return { ...provider, ...(result?.data || {}), status: result?.data?.status || "ERROR" };
      } catch (err) {
        const message = err?.message || "Unable to check provider health.";
        const status = err?.data?.data?.status
          || (err?.status === 403 ? "ACCESS_DENIED" : "ERROR");
        return { ...provider, ...err?.data?.data, status, message };
      }
    }));
    setHealth(results);
    try {
      const storageResult = await apiRequest("/database-providers/storage");
      setStorage(storageResult?.data?.databases || []);
    } catch {
      setStorage([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadHealth(); }, [loadHealth]);

  const connected = health.filter((item) => item.status === "CONNECTED").length;
  const configured = health.filter((item) => item.status !== "NOT_CONFIGURED").length;
  const primary = { id: "sqlite", name: "SQLite", type: "Primary application database", status: "PRIMARY" };
  const allDatabases = [primary, ...health];

  return (
    <AdminPageContainer>
      <PageHeader
        title={section.title}
        description={section.description}
        actions={<button type="button" onClick={loadHealth} disabled={loading} className="rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-muted disabled:opacity-50">{loading ? "Checking..." : "Refresh status"}</button>}
      />
      {error && <ErrorState message={error} onRetry={loadHealth} />}
      {location.pathname === "/admin/databases" && (
        <>
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Metric label="Database providers" value={allDatabases.length} hint="Primary + external providers" />
            <Metric label="Connected external" value={loading ? "—" : connected} hint="Live health checks" />
            <Metric label="Configured external" value={loading ? "—" : configured} hint="Based on provider configuration" />
            <Metric label="Storage metrics" value={storage.length ? "Live" : "—"} hint="Actual database sizes + local disk capacity" />
          </section>
          <div className="grid gap-4 xl:grid-cols-2">
            <InfoPanel title="Database inventory">View the primary SQLite database and configured cloud database providers, including their current connection status.</InfoPanel>
            <InfoPanel title="Migration safety">Migration execution is not enabled in this phase. Source/destination selection, schema mapping, dry-run validation, approval and audit logging must be implemented before data can be moved.</InfoPanel>
          </div>
          <DatabaseTable rows={allDatabases} />
        </>
      )}
      {location.pathname === "/admin/databases/inventory" && <DatabaseTable rows={allDatabases} />}
      {location.pathname === "/admin/databases/storage" && (
        <>
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Metric label="Databases monitored" value={storage.length || "—"} hint="SQLite + configured PostgreSQL providers" />
            <Metric label="Known database usage" value={formatBytes(storage.reduce((sum, item) => sum + (Number(item.usedBytes) || 0), 0))} hint="Sum of available actual database sizes" />
            <Metric label="Configured quotas" value={storage.filter((item) => Number.isFinite(item.quotaBytes)).length} hint="Provider limits verified and reported" />
            <Metric label="Last checked" value={storage[0]?.checkedAt ? new Date(storage[0].checkedAt).toLocaleTimeString() : "—"} hint="Refresh status to update metrics" />
          </section>
          <div className="grid gap-4 md:grid-cols-2">
            {storage.map((item) => (
              <article key={item.provider} className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-foreground">{item.name}</h2><p className="mt-1 text-xs text-muted-foreground">{item.database || (item.provider === "sqlite" ? "Primary application database" : "External PostgreSQL database")}</p></div><StatusPill status={item.status || "ERROR"} /></div>
                <div className="mt-5 grid grid-cols-2 gap-4">
                  <div><p className="text-xs text-muted-foreground">Database used</p><p className="mt-1 text-xl font-bold tabular-nums text-foreground">{item.usedBytes != null ? formatBytes(item.usedBytes) : "—"}</p></div>
                  <div><p className="text-xs text-muted-foreground">{item.provider === "sqlite" ? "Local disk total" : "Plan / Storage limit"}</p><p className="mt-1 text-xl font-bold tabular-nums text-foreground">{item.provider === "sqlite" ? formatBytes(item.filesystemTotalBytes) : item.quotaBytes != null ? formatBytes(item.quotaBytes) : "Not available"}</p></div>
                  <div><p className="text-xs text-muted-foreground">{item.provider === "sqlite" ? "Local disk available" : "Available"}</p><p className="mt-1 font-semibold text-foreground">{item.provider === "sqlite" ? formatBytes(item.filesystemAvailableBytes) : item.availableBytes != null ? formatBytes(item.availableBytes) : "Not available"}</p></div>
                  <div><p className="text-xs text-muted-foreground">{item.provider === "sqlite" ? "Overall disk used" : "Database usage"}</p><p className="mt-1 font-semibold text-foreground">{item.quotaBytes > 0 && item.usedBytes != null ? `${((item.usedBytes / item.quotaBytes) * 100).toFixed(1)}%` : item.filesystemUsedPercent != null ? `${item.filesystemUsedPercent}%` : "Not available"}</p></div>
                </div>
                {(item.quotaBytes > 0 && item.usedBytes != null || item.filesystemUsedPercent != null) && (
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>{item.provider === "sqlite" ? "Filesystem capacity used" : "Plan quota used"}</span><span>{item.quotaBytes > 0 && item.usedBytes != null ? `${((item.usedBytes / item.quotaBytes) * 100).toFixed(1)}%` : `${item.filesystemUsedPercent}%`}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, item.quotaBytes > 0 && item.usedBytes != null ? (item.usedBytes / item.quotaBytes) * 100 : item.filesystemUsedPercent)}%` }} /></div>
                  </div>
                )}
                {item.provider === "sqlite" && <p className="mt-4 text-xs leading-5 text-muted-foreground">Database used includes the SQLite database, WAL and shared-memory files. Disk capacity/free space is for the whole drive or mounted filesystem shared by other files; its percentage is not SQLite-only.</p>}
                {item.provider !== "sqlite" && item.usedBytes != null && <p className="mt-4 text-xs leading-5 text-muted-foreground">Actual database size from PostgreSQL. Provider plan quota and remaining cloud storage are not exposed by this SQL connection, so percentage is shown only when a verified quota is available.</p>}
                {item.status === "NOT_CONFIGURED" && <p className="mt-3 text-xs text-muted-foreground">Configure this provider before its storage can be measured.</p>}
                {item.status === "NOT_REACHABLE" && <p className="mt-3 text-xs text-muted-foreground">Storage could not be read. Check provider connection health.</p>}
              </article>
            ))}
          </div>
        </>
      )}
      {location.pathname === "/admin/databases/performance" && <DatabaseTable rows={allDatabases} showPerformance />}
      {location.pathname === "/admin/databases/migration" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <InfoPanel title="Migration workflow">The migration interface is planned as a separate, approval-controlled workflow. It will include source and destination selection, object/table selection, schema compatibility checks, dry run, row counts, checksum validation and a final execution approval.</InfoPanel>
          <InfoPanel title="Safety controls">No migration is executed from this page. Existing SQLite data remains untouched. Before enabling execution, the backend must implement backup/restore, resumable jobs, conflict handling, rollback strategy and audit records.</InfoPanel>
          <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-5 md:col-span-2"><p className="font-semibold text-foreground">Migration engine not enabled</p><p className="mt-1 text-sm text-muted-foreground">This is an informational placeholder. Provider connections alone do not guarantee that cross-database migration is safe or supported.</p></div>
        </div>
      )}
      {location.pathname === "/admin/databases/migration-history" && (
        <InfoPanel title="No migration history yet">Migration history will appear here after the approved migration engine is implemented and a migration job has been run. No historical activity is fabricated.</InfoPanel>
      )}
      <p className="text-xs leading-5 text-muted-foreground">Storage capacity and used-space values are intentionally not inferred from connection health. Database credentials and full connection strings are never displayed in this management UI.</p>
    </AdminPageContainer>
  );
}

function formatBytes(value) {
  if (!Number.isFinite(value)) return "—";
  if (value < 1024) return `${value} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let size = value / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${size.toFixed(2)} ${units[unit]}`;
}

function DatabaseTable({ rows, showPerformance = false }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card/90 shadow-sm">
      <div className="border-b border-border p-5"><h2 className="font-semibold text-foreground">Database providers</h2><p className="mt-1 text-xs text-muted-foreground">Credentials and connection strings are hidden.</p></div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-border text-left text-sm">
          <thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Database</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Status</th>{showPerformance && <><th className="px-4 py-3">Latency</th><th className="px-4 py-3">Server</th></>}</tr></thead>
          <tbody className="divide-y divide-border/70">
            {rows.map((row) => <tr key={row.id}><td className="px-4 py-3 font-semibold text-foreground">{row.name}</td><td className="px-4 py-3 text-muted-foreground">{row.type}</td><td className="px-4 py-3"><StatusPill status={row.status || "ERROR"} /></td>{showPerformance && <><td className="px-4 py-3 tabular-nums">{row.latencyMs != null ? `${row.latencyMs} ms` : "—"}</td><td className="px-4 py-3 text-xs text-muted-foreground">{row.serverVersion || "—"}</td></>}</tr>)}
          </tbody>
        </table>
      </div>
    </section>
  );
}
