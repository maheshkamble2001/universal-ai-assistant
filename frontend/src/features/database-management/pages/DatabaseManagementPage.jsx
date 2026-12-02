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
  const primary = { id: "sqlite", name: "SQLite Backup", type: "Backup / local source database", status: "PRIMARY" };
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
            <InfoPanel title="Migration safety">Data-copy migration is not enabled in this phase. Source/destination selection, schema mapping, dry-run validation and data-transfer verification must be implemented before records can be moved.</InfoPanel>
          </div>
          <DatabaseTable rows={allDatabases} />
        </>
      )}
      {location.pathname === "/admin/databases/inventory" && <DatabaseTable rows={allDatabases} />}
      {location.pathname === "/admin/databases/storage" && (
        <>
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Metric label="Databases monitored" value={storage.length || "—"} hint="SQLite Backup + configured PostgreSQL providers" />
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
      {location.pathname === "/admin/databases/migration" && <MigrationExplorer />}
      {location.pathname === "/admin/databases/migration-history" && (
        <InfoPanel title="No migration history yet">Migration history will appear here after the data-transfer engine is implemented and a migration job has been run. No historical activity is fabricated.</InfoPanel>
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
  const [databaseSearch, setDatabaseSearch] = useState("");
  const filteredRows = rows.filter((row) => (row.name + " " + row.type + " " + row.id).toLocaleLowerCase().includes(databaseSearch.trim().toLocaleLowerCase()));
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card/90 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5"><div><h2 className="font-semibold text-foreground">Database providers</h2><p className="mt-1 text-xs text-muted-foreground">Credentials and connection strings are hidden.</p></div><input type="search" value={databaseSearch} onChange={(event) => setDatabaseSearch(event.target.value)} placeholder="Search databases..." aria-label="Search databases" className="w-full max-w-xs rounded-xl border border-border bg-background px-3 py-2 text-sm" /></div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-border text-left text-sm">
          <thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Database</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Status</th>{showPerformance && <><th className="px-4 py-3">Latency</th><th className="px-4 py-3">Server</th></>}</tr></thead>
          <tbody className="divide-y divide-border/70">
            {filteredRows.map((row) => <tr key={row.id}><td className="px-4 py-3 font-semibold text-foreground">{row.name}</td><td className="px-4 py-3 text-muted-foreground">{row.type}</td><td className="px-4 py-3"><StatusPill status={row.status || "ERROR"} /></td>{showPerformance && <><td className="px-4 py-3 tabular-nums">{row.latencyMs != null ? `${row.latencyMs} ms` : "—"}</td><td className="px-4 py-3 text-xs text-muted-foreground">{row.serverVersion || "—"}</td></>}</tr>)}
            {!filteredRows.length && <tr><td colSpan={showPerformance ? 5 : 3} className="px-4 py-6 text-center text-sm text-muted-foreground">No databases match this search.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}



function TableOperations() {
  const [providerId, setProviderId] = useState("neon");
  const [operation, setOperation] = useState("CREATE_TABLE");
  const [schema, setSchema] = useState("public");
  const [table, setTable] = useState("");
  const [columnsJson, setColumnsJson] = useState('[{"name":"id","dataType":"INTEGER","nullable":false,"primaryKey":true}]');
  const [statusMessage, setStatusMessage] = useState("");
  const [operationError, setOperationError] = useState("");
  const [busy, setBusy] = useState(false);

  const requestBody = () => {
    const body = { operation, schema: schema.trim(), table: table.trim() };
    if (operation === "CREATE_TABLE") {
      try { body.columns = JSON.parse(columnsJson); }
      catch { throw new Error("Columns JSON is invalid. Please correct it before execution."); }
    }
    return body;
  };

  const executeOperation = async () => {
    const destructive = operation === "DELETE_TABLE" || operation === "TRUNCATE_TABLE";
    const confirmation = destructive
      ? window.confirm(`This will permanently ${operation === "DELETE_TABLE" ? "delete" : "empty"} ${schema}.${table}. Continue?`)
      : true;
    if (!confirmation) return;
    setBusy(true); setOperationError(""); setStatusMessage("");
    try {
      const result = await apiRequest(`/database-migration/${providerId}/operations/execute`, {
        method: "POST", body: requestBody(),
      });
      setStatusMessage(result?.message || "Database operation completed successfully.");
    } catch (err) {
      setOperationError(err?.message || "Database operation failed.");
    } finally { setBusy(false); }
  };

  return (
    <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
      <div><h2 className="font-semibold text-foreground">PostgreSQL Table Operations</h2><p className="mt-1 text-sm text-muted-foreground">Run validated table operations directly. Destructive actions require an explicit confirmation.</p></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="text-sm font-medium text-foreground">Destination database
          <select value={providerId} onChange={(event) => setProviderId(event.target.value)} className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2">
            <option value="neon">Neon PostgreSQL</option><option value="prisma-postgres">Prisma Postgres</option><option value="aiven-postgres">Aiven PostgreSQL</option><option value="supabase-postgres">Supabase PostgreSQL</option>
          </select>
        </label>
        <label className="text-sm font-medium text-foreground">Operation
          <select value={operation} onChange={(event) => setOperation(event.target.value)} className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2">
            <option value="CREATE_TABLE">Create Table</option><option value="DELETE_TABLE">Delete Table</option><option value="TRUNCATE_TABLE">Truncate Table</option>
          </select>
        </label>
        <label className="text-sm font-medium text-foreground">Schema
          <input value={schema} onChange={(event) => setSchema(event.target.value)} maxLength={63} className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-foreground">Table name
          <input value={table} onChange={(event) => setTable(event.target.value)} maxLength={63} placeholder="e.g. app_records" className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2" />
        </label>
      </div>
      {operation === "CREATE_TABLE" && <label className="mt-3 block text-sm font-medium text-foreground">Column definitions (JSON)
        <textarea value={columnsJson} onChange={(event) => setColumnsJson(event.target.value)} rows={5} spellCheck={false} className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs" />
        <span className="mt-1 block text-xs text-muted-foreground">Allowed types: TEXT, VARCHAR(255), INTEGER, BIGINT, NUMERIC, BOOLEAN, DATE, TIMESTAMP, TIMESTAMPTZ, UUID, JSONB. Maximum 50 columns.</span>
      </label>}
      <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground">
        <strong className="text-foreground">Direct execution</strong>
        <p className="mt-1">No approval workflow is used for database actions. Master Admin authorization, schema validation and audit logging remain enabled. Delete and Truncate cannot be undone.</p>
      </div>
      {operationError && <p role="alert" className="mt-3 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-300">{operationError}</p>}
      {statusMessage && <p role="status" className="mt-3 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">{statusMessage}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={executeOperation} disabled={busy || !table.trim() || !schema.trim()} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Executing..." : "Execute operation"}</button>
      </div>
    </section>
  );
}

function MigrationExplorer() {
  const [source, setSource] = useState("sqlite");
  const [tables, setTables] = useState([]);
  const [tableSearch, setTableSearch] = useState("");
  const [selectedTable, setSelectedTable] = useState("");
  const [columns, setColumns] = useState([]);
  const [loadingTables, setLoadingTables] = useState(false);
  const [loadingColumns, setLoadingColumns] = useState(false);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [schemaSummary, setSchemaSummary] = useState(null);
  const [destination, setDestination] = useState("neon");
  const [migrating, setMigrating] = useState(false);
  const [migrationResult, setMigrationResult] = useState(null);

  const loadSchemaSummary = useCallback(async () => {
    try {
      const result = await apiRequest("/database-migration/sqlite/schema");
      setSchemaSummary(result?.data || null);
    } catch (err) {
      setLoadError(err?.message || "Unable to inspect the complete SQLite schema.");
    }
  }, []);

  const runMigration = async () => {
    if (!window.confirm("This will create all SQLite tables and copy all records to the selected PostgreSQL database. The destination must be empty. Continue?")) return;
    setMigrating(true);
    setMigrationResult(null);
    setLoadError("");
    setMessage("");
    try {
      const result = await apiRequest("/database-migration/" + destination + "/migrate/sqlite", { method: "POST", body: {} });
      setMigrationResult(result?.data || null);
      setMessage(result?.message || "Migration completed and verified.");
    } catch (err) {
      setLoadError(err?.message || "Migration failed. The destination transaction was rolled back.");
    } finally {
      setMigrating(false);
    }
  };

  const loadTables = useCallback(async () => {
    setLoadingTables(true);
    setLoadError("");
    setMessage("");
    setSelectedTable("");
    setColumns([]);
    try {
      const result = await apiRequest(`/database-migration/${source}/tables`);
      setTables(result?.data || []);
      if (!(result?.data || []).length) setMessage("No user tables found in this database.");
    } catch (err) {
      setTables([]);
      setLoadError(err?.message || "Unable to load database tables.");
    } finally {
      setLoadingTables(false);
    }
  }, [source]);

  useEffect(() => { loadTables(); }, [loadTables]);
  useEffect(() => { loadSchemaSummary(); }, [loadSchemaSummary]);

  const selectTable = async (item) => {
    setSelectedTable(item.name);
    setColumns([]);
    setLoadingColumns(true);
    setLoadError("");
    try {
      const result = await apiRequest(`/database-migration/${source}/tables/${encodeURIComponent(item.schema)}/${encodeURIComponent(item.name)}/columns`);
      setColumns(result?.data || []);
    } catch (err) {
      setLoadError(err?.message || "Unable to load table columns.");
    } finally {
      setLoadingColumns(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="font-semibold text-foreground">Database Explorer</h2><p className="mt-1 text-sm text-muted-foreground">Inspect schemas and manage PostgreSQL tables directly as Master Admin.</p></div>
          <button type="button" onClick={loadTables} disabled={loadingTables} className="rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50">{loadingTables ? "Loading..." : "Refresh tables"}</button>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-sm font-medium text-foreground">Source database
            <select value={source} onChange={(event) => setSource(event.target.value)} className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2">
              <option value="sqlite">SQLite Backup (read-only source)</option>
              <option value="neon">Neon PostgreSQL</option>
              <option value="prisma-postgres">Prisma PostgreSQL</option>
              <option value="aiven-postgres">Aiven PostgreSQL</option>
              <option value="supabase-postgres">Supabase PostgreSQL</option>
            </select>
          </label>
          <div className="rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground"><strong className="text-foreground">Safety mode</strong><p className="mt-1">SQLite Backup is read-only. PostgreSQL table operations execute directly after validation and confirmation.</p></div>
        </div>
        {loadError && <p role="alert" className="mt-3 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-300">{loadError}</p>}
        {schemaSummary && (
          <div className="mt-4 rounded-xl border border-border bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h3 className="font-semibold text-foreground">Complete SQLite schema</h3><p className="mt-1 text-sm text-muted-foreground">{schemaSummary.tableCount} tables · {Number(schemaSummary.totalRows || 0).toLocaleString()} records · primary keys, foreign keys and indexes inspected</p></div>
              <div className="flex flex-wrap gap-2">
                <select value={destination} onChange={(event) => setDestination(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm" aria-label="Migration destination">
                  <option value="neon">Neon PostgreSQL</option><option value="prisma-postgres">Prisma PostgreSQL</option><option value="aiven-postgres">Aiven PostgreSQL</option><option value="supabase-postgres">Supabase PostgreSQL</option>
                </select>
                <button type="button" onClick={runMigration} disabled={migrating || !schemaSummary.tableCount} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{migrating ? "Migrating..." : "Create all tables + migrate data"}</button>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">The destination must be empty. All tables are created before records are copied. The process stops and rolls back on an error. SQLite source data is read-only.</p>
            <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-border">
              {schemaSummary.tables?.map((table) => <div key={table.name} className="flex items-center justify-between gap-3 border-b border-border px-3 py-2 text-xs last:border-0"><span className="font-medium text-foreground">{table.name}</span><span className="text-muted-foreground">{table.columns.length} columns · {table.foreignKeys.length} FK · {table.rowCount} rows</span></div>)}
            </div>
          </div>
        )}
        {migrationResult && <div role="status" className="mt-3 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">Verified: {migrationResult.tableCount} tables and {Number(migrationResult.totalRows || 0).toLocaleString()} records copied to {destination}.</div>}
        {message && <p className="mt-3 text-sm text-muted-foreground">{message}</p>}
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold text-foreground">Tables {tables.length > 0 && <span className="text-muted-foreground">({tables.length})</span>}</h3><input type="search" value={tableSearch} onChange={(event) => setTableSearch(event.target.value)} placeholder="Search tables..." aria-label="Search tables" className="w-full max-w-xs rounded-xl border border-border bg-background px-3 py-2 text-sm" /></div>
          <div className="mt-3 max-h-[440px] space-y-2 overflow-y-auto">
            {loadingTables && <p className="text-sm text-muted-foreground">Discovering tables...</p>}
            {!loadingTables && tables.filter((item) => `${item.schema}.${item.name}`.toLocaleLowerCase().includes(tableSearch.trim().toLocaleLowerCase())).map((item) => <button type="button" key={`${item.schema}.${item.name}`} onClick={() => selectTable(item)} className={`flex w-full items-center justify-between rounded-xl border px-3 py-3 text-left text-sm transition ${selectedTable === item.name ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}><span className="font-medium text-foreground">{item.name}</span><span className="text-xs text-muted-foreground">{item.schema}</span></button>)}
            {!loadingTables && !tables.filter((item) => `${item.schema}.${item.name}`.toLocaleLowerCase().includes(tableSearch.trim().toLocaleLowerCase())).length && !loadError && <p className="text-sm text-muted-foreground">No tables to display.</p>}
          </div>
        </section>
        <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
          <h3 className="font-semibold text-foreground">Columns {selectedTable && <span className="text-muted-foreground">· {selectedTable}</span>}</h3>
          <div className="mt-3 overflow-x-auto">
            {loadingColumns && <p className="text-sm text-muted-foreground">Loading columns...</p>}
            {!loadingColumns && !selectedTable && <p className="text-sm text-muted-foreground">Select a table to inspect its schema.</p>}
            {!loadingColumns && columns.length > 0 && <table className="min-w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Column</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Nullable</th><th className="py-2">Key</th></tr></thead><tbody className="divide-y divide-border">{columns.map((column) => <tr key={column.name}><td className="py-2 pr-3 font-medium text-foreground">{column.name}</td><td className="py-2 pr-3 text-muted-foreground">{column.dataType}</td><td className="py-2 pr-3 text-muted-foreground">{column.nullable ? "Yes" : "No"}</td><td className="py-2 text-muted-foreground">{column.primaryKey ? "Primary" : "—"}</td></tr>)}</tbody></table>}
          </div>
        </section>
      </div>
      <TableOperations />
    </div>
  );
}
