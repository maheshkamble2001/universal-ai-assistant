import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

const providers = [
  { id: "neon", name: "Neon PostgreSQL", type: "Managed PostgreSQL" },
  { id: "prisma", name: "Prisma PostgreSQL", type: "Managed PostgreSQL" },
  { id: "supabase", name: "Supabase PostgreSQL", type: "Managed PostgreSQL" },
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
    description: "Review migration runs, validation outcomes and audit history stored in Supabase.",
  },
};

function StatusPill({ status }) {
  const styles = {
    CONNECTED: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
    PRIMARY: "bg-sky-500/10 text-sky-600 dark:text-sky-300",
    NOT_CONFIGURED: "bg-muted text-muted-foreground",
    NOT_REACHABLE: "bg-rose-500/10 text-rose-600 dark:text-rose-300",
    DISCONNECTED: "bg-rose-500/10 text-rose-600 dark:text-rose-300",
    DISABLED: "bg-muted text-muted-foreground",
    CONFIGURATION_ERROR: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
    ACCESS_DENIED: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
    ERROR: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
    METRIC_UNSUPPORTED: "bg-muted text-muted-foreground",
    METRIC_ERROR: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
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
    try {
      const result = await apiRequest("/databases/health");
      if (!result?.success || !Array.isArray(result?.data?.databases)) {
        throw new Error(result?.message || "Unable to load database connection health.");
      }
      const healthById = new Map(result.data.databases.map((item) => [item.id, item]));
      setHealth(providers.map((provider) => ({
        ...provider,
        ...(healthById.get(provider.id) || {}),
        status: healthById.get(provider.id)?.status || "NOT_CONFIGURED",
      })));
      try {
        const storageResult = await apiRequest("/databases/storage");
        setStorage(storageResult?.success && Array.isArray(storageResult?.data?.storage) ? storageResult.data.storage : []);
      } catch {
        setStorage([]);
      }
    } catch (err) {
      setError(err?.message || "Unable to check database connections.");
      setHealth(providers.map((provider) => ({ ...provider, status: "ERROR", message: err?.message || "Health check failed." })));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadHealth(); }, [loadHealth]);

  const connected = health.filter((item) => item.status === "CONNECTED").length;
  const configured = health.filter((item) => item.configured === true).length;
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
            <InfoPanel title="Migration safety">Migration preview and execution are available from the Data Migration page. Review the selected source tables, destination schema warnings and execution report before proceeding.</InfoPanel>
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
      {location.pathname === "/admin/databases/migration-history" && <MigrationHistoryPanel />}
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
      const result = await apiRequest(`/migrations/${providerId}/operations/execute`, {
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
            <option value="neon">Neon PostgreSQL</option><option value="prisma">Prisma PostgreSQL</option><option value="supabase">Supabase PostgreSQL</option>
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
  const [tables, setTables] = useState([]);
  const [selectedTables, setSelectedTables] = useState([]);
  const [search, setSearch] = useState("");
  const [destination, setDestination] = useState("neon");
  const [loading, setLoading] = useState(true);
  const [migrating, setMigrating] = useState(false);
  const [migrationStage, setMigrationStage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [destinationTables, setDestinationTables] = useState([]);
  const [destinationSearch, setDestinationSearch] = useState("");
  const [loadingDestinationTables, setLoadingDestinationTables] = useState(false);
  const [destinationTablesError, setDestinationTablesError] = useState("");
  const [tableAction, setTableAction] = useState("");
  const [tableActionMessage, setTableActionMessage] = useState("");

  const loadDestinationTables = useCallback(async () => {
    setLoadingDestinationTables(true);
    setDestinationTablesError("");
    setTableActionMessage("");
    try {
      const response = await apiRequest(`/migrations/${destination}/tables`);
      const payload = response?.data;
      const rawTables = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.tables)
          ? payload.tables
          : Array.isArray(response?.tables)
            ? response.tables
            : [];
      const normalizedTables = rawTables
        .map((table) => typeof table === "string" ? { name: table } : table)
        .filter((table) => table && typeof table.name === "string")
        .map((table) => ({
          ...table,
          schema: table.schema || (destination === "sqlite" ? "main" : "public"),
          columns: Array.isArray(table.columns) ? table.columns : [],
          rowCount: Number.isFinite(Number(table.rowCount)) ? Number(table.rowCount) : 0,
        }));
      setDestinationTables(normalizedTables);
    } catch (err) {
      setDestinationTables([]);
      setDestinationTablesError(err?.message || "Unable to load destination tables. Check the provider connection.");
    } finally {
      setLoadingDestinationTables(false);
    }
  }, [destination]);

  const runDestinationTableAction = async (item, operation) => {
    const qualifiedName = `${item.schema}.${item.name}`;
    const actionLabel = operation === "DELETE_TABLE" ? "permanently delete" : "remove all rows from";
    if (!window.confirm(`Are you sure you want to ${actionLabel} ${qualifiedName} in ${destination}? This action cannot be undone.`)) return;
    setTableAction(`${operation}:${qualifiedName}`);
    setTableActionMessage("");
    try {
      const response = await apiRequest(`/migrations/${destination}/operations/execute`, {
        method: "POST",
        body: { operation, schema: item.schema, table: item.name },
      });
      setTableActionMessage(response?.message || `${qualifiedName} updated successfully.`);
      await loadDestinationTables();
    } catch (err) {
      setTableActionMessage(err?.message || `Unable to ${operation === "DELETE_TABLE" ? "delete" : "truncate"} ${qualifiedName}.`);
    } finally {
      setTableAction("");
    }
  };

  const loadSchema = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest("/migrations/sqlite/schema");
      const rawTables = Array.isArray(response?.data?.tables) ? response.data.tables : [];
      // Normalize provider schema responses: SQLite introspection may only return columns.
      const sourceTables = rawTables
        .filter((table) => table && typeof table.name === "string")
        .map((table) => ({
          ...table,
          columns: Array.isArray(table.columns) ? table.columns : [],
          foreignKeys: Array.isArray(table.foreignKeys) ? table.foreignKeys : [],
          unsupportedFeatures: Array.isArray(table.unsupportedFeatures) ? table.unsupportedFeatures : [],
          rowCount: Number.isFinite(Number(table.rowCount)) ? Number(table.rowCount) : 0,
          schema: table.schema || "main",
        }));
      setTables(sourceTables);
      setSelectedTables((current) => current.filter((name) => sourceTables.some((table) => table.name === name)));
    } catch (err) {
      setError(err?.message || "Unable to load SQLite tables.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadSchema(); }, [loadSchema]);
  useEffect(() => { loadDestinationTables(); }, [loadDestinationTables]);

  const filteredDestinationTables = (Array.isArray(destinationTables) ? destinationTables : []).filter((table) =>
    `${table.schema}.${table.name}`.toLocaleLowerCase().includes(destinationSearch.trim().toLocaleLowerCase())
  );

  const filteredTables = tables.filter((table) => String(table.name || "").toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const selectedRows = tables.filter((table) => selectedTables.includes(table.name));
  const selectedRowsCount = selectedRows.reduce((sum, table) => sum + Number(table.rowCount || 0), 0);
  const allVisibleSelected = filteredTables.length > 0 && filteredTables.every((table) => selectedTables.includes(table.name));

  const toggleTable = (name) => {
    setSelectedTables((current) => current.includes(name)
      ? current.filter((item) => item !== name)
      : [...current, name]);
    setResult(null);
  };

  const toggleVisible = () => {
    setSelectedTables((current) => allVisibleSelected
      ? current.filter((name) => !filteredTables.some((table) => table.name === name))
      : [...new Set([...current, ...filteredTables.map((table) => table.name)])]);
    setResult(null);
  };

  const runMigration = async () => {
    if (!selectedTables.length) {
      setError("Select at least one table.");
      return;
    }
    const selectedNames = selectedRows.map((table) => table.name);
    setMigrating(true);
    setMigrationStage("Generating a fresh migration preview...");
    setError("");
    setResult(null);
    try {
      const previewResponse = await apiRequest("/migrations/preview", {
        method: "POST",
        body: { sourceId: "sqlite", targetId: destination, selectedTables: selectedNames, conflictPolicy: "FAIL_IF_EXISTS" },
      });
      const preview = previewResponse?.data;
      if (!preview?.planHash) throw new Error("Migration preview did not return a valid plan hash.");
      setMigrationStage("Preview validated. Preparing destination execution...");
      const schemaErrors = Number(preview.summary?.schemaErrors || 0);
      if (schemaErrors > 0) throw new Error("Migration blocked: preview found " + schemaErrors + " unsupported or incompatible column definitions. Review the schema warnings before execution.");
      const warningCount = Number(preview.summary?.migrationWarnings || 0);
      const message = `Preview ready: ${preview.summary?.totalTables || selectedNames.length} tables, ${selectedRowsCount.toLocaleString()} estimated source rows, ${warningCount} schema/migration warnings. Execute migration to ${destination}? Existing source SQLite data will remain unchanged; destination tables must be empty.`;
      if (!window.confirm(message)) return;
      setMigrationStage("Copying data in batches and verifying destination row counts...");
      const response = await apiRequest("/migrations/execute", {
        method: "POST",
        body: { sourceId: "sqlite", targetId: destination, selectedTables: selectedNames, planHash: preview.planHash, batchSize: 500 },
      });
      setResult(response?.data || null);
      setMigrationStage("Migration completed and verification report received.");
    } catch (err) {
      const payload = err?.data || {};
      const diagnostic = payload?.data || {};
      const details = diagnostic.details || diagnostic.unsupportedTables || [];
      const detailText = details.length
        ? ` Details: ${details.map((item) => typeof item === "string" ? item : item.table ? `${item.table}: ${item.requires || (item.features || []).join(", ")}` : JSON.stringify(item)).join("; ")}`
        : "";
      const contextText = [
        payload.code ? `Code: ${payload.code}` : "",
        diagnostic.phase ? `Phase: ${diagnostic.phase}` : "",
        diagnostic.table ? `Table: ${diagnostic.table}` : "",
        diagnostic.databaseError ? `Database error: ${diagnostic.databaseError}` : "",
        diagnostic.constraint ? `Constraint: ${diagnostic.constraint}` : "",
        diagnostic.detail ? `Detail: ${diagnostic.detail}` : "",
        diagnostic.hint ? `Hint: ${diagnostic.hint}` : "",
      ].filter(Boolean).join(" · ");
      setError([err?.message || "Migration failed.", contextText, detailText].filter(Boolean).join(" "));
      setMigrationStage("Migration stopped. Review the error and migration history.");
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-foreground">SQLite → PostgreSQL</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose only the tables you want to migrate.</p>
          </div>
          <button type="button" onClick={loadSchema} disabled={loading || migrating} className="rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50">
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Source tables</p><p className="mt-1 text-xl font-bold text-foreground">{tables.length}</p></div>
          <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Selected tables</p><p className="mt-1 text-xl font-bold text-foreground">{selectedTables.length}</p></div>
          <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Selected records</p><p className="mt-1 text-xl font-bold text-foreground">{selectedRowsCount.toLocaleString()}</p></div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="text-sm font-medium text-foreground">Source
            <input value="SQLite (read-only)" readOnly className="mt-1 block w-full rounded-xl border border-border bg-muted px-3 py-2 text-sm text-muted-foreground" />
          </label>
          <label className="text-sm font-medium text-foreground">Destination
            <select value={destination} onChange={(event) => setDestination(event.target.value)} className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2 text-sm">
              <option value="neon">Neon PostgreSQL</option>
              <option value="prisma">Prisma PostgreSQL</option>
              <option value="supabase">Supabase PostgreSQL</option>
            </select>
          </label>
          <div className="flex items-end">
            <button type="button" onClick={runMigration} disabled={loading || migrating || selectedTables.length === 0} className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50 sm:w-auto">
              {migrating ? "Working..." : `Migrate ${selectedTables.length} tables`}
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">A fresh preview is generated before execution. Destination tables must be empty; any failure rolls back the migration transaction.</p>
      </section>

      {migrationStage && <p role="status" aria-live="polite" className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground">{migrationStage}</p>}
      {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-300">{error}</p>}
      {result && <div role="status" className="rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">Verified: {result.tables?.length || selectedTables.length} selected tables and {Number(result.totalRowsInserted || 0).toLocaleString()} records migrated to {destination}.</div>}

      <section className="overflow-hidden rounded-2xl border border-border bg-card/90 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div>
            <h3 className="font-semibold text-foreground">Destination tables</h3>
            <p className="mt-1 text-xs text-muted-foreground">View tables in the selected PostgreSQL database. Truncate clears rows; Delete removes the table structure too.</p>
          </div>
          <div className="flex items-center gap-2">
            <input type="search" value={destinationSearch} onChange={(event) => setDestinationSearch(event.target.value)} placeholder="Search destination..." aria-label="Search destination tables" className="w-full max-w-xs rounded-xl border border-border bg-background px-3 py-2 text-sm" />
            <button type="button" onClick={loadDestinationTables} disabled={loadingDestinationTables || Boolean(tableAction)} className="rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">{loadingDestinationTables ? "Loading..." : "Refresh"}</button>
          </div>
        </div>
        {destinationTablesError && <p role="alert" className="border-b border-border px-4 py-3 text-sm text-rose-600 dark:text-rose-300">{destinationTablesError}</p>}
        {tableActionMessage && <p role="status" className="border-b border-border px-4 py-3 text-sm text-muted-foreground">{tableActionMessage}</p>}
        <div className="divide-y divide-border">
          {loadingDestinationTables && <p className="p-4 text-sm text-muted-foreground">Loading destination tables...</p>}
          {!loadingDestinationTables && filteredDestinationTables.map((item) => {
            const key = `${item.schema}.${item.name}`;
            const busy = tableAction.endsWith(key);
            return (
              <div key={key} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.schema}</p>
                </div>
                <button type="button" onClick={() => runDestinationTableAction(item, "TRUNCATE_TABLE")} disabled={Boolean(tableAction)} className="rounded-lg border border-amber-500/40 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-500/10 disabled:opacity-50">{busy && tableAction.startsWith("TRUNCATE_TABLE") ? "Truncating..." : "Truncate"}</button>
                <button type="button" onClick={() => runDestinationTableAction(item, "DELETE_TABLE")} disabled={Boolean(tableAction)} className="rounded-lg border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/10 disabled:opacity-50">{busy && tableAction.startsWith("DELETE_TABLE") ? "Deleting..." : "Delete"}</button>
              </div>
            );
          })}
          {!loadingDestinationTables && !filteredDestinationTables.length && <p className="p-4 text-sm text-muted-foreground">{destinationTables.length ? "No destination tables match this search." : "No tables exist in the selected destination database."}</p>}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-card/90 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div><h3 className="font-semibold text-foreground">Select tables</h3><p className="mt-1 text-xs text-muted-foreground">Select individual tables or all filtered results.</p></div>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tables..." aria-label="Search source tables" className="w-full max-w-xs rounded-xl border border-border bg-background px-3 py-2 text-sm" />
        </div>
        <div className="flex items-center justify-between border-b border-border px-4 py-3 text-sm">
          <label className="flex items-center gap-2 font-medium text-foreground">
            <input type="checkbox" checked={allVisibleSelected} onChange={toggleVisible} disabled={!filteredTables.length || loading} />
            Select all visible
          </label>
          <span className="text-xs text-muted-foreground">{filteredTables.length} shown</span>
        </div>
        <div className="max-h-[520px] overflow-y-auto divide-y divide-border">
          {loading && <p className="p-4 text-sm text-muted-foreground">Loading SQLite tables...</p>}
          {!loading && filteredTables.map((table) => (
            <label key={table.name} className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-muted/40">
              <input type="checkbox" checked={selectedTables.includes(table.name)} onChange={() => toggleTable(table.name)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">{table.name}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{(table.columns || []).length} columns · {(table.foreignKeys || []).length} foreign keys · {Number(table.rowCount || 0).toLocaleString()} rows</span>
              </span>
              {table.unsupportedFeatures?.length > 0 && <span className="rounded-full bg-amber-500/10 px-2 py-1 text-xs text-amber-700 dark:text-amber-300">Needs review</span>}
            </label>
          ))}
          {!loading && !filteredTables.length && <p className="p-4 text-sm text-muted-foreground">No tables match this search.</p>}
        </div>
      </section>
    </div>
  );
}


function MigrationHistoryPanel() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  const loadHistory = useCallback(async (page = 1) => {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ page: String(page), limit: "20" });
      if (status) query.set("status", status);
      if (search.trim()) query.set("search", search.trim());
      const response = await apiRequest(`/migrations/history?${query.toString()}`);
      if (!response?.success || !Array.isArray(response?.data?.items)) throw new Error(response?.message || "Unable to load migration history.");
      setItems(response.data.items);
      setPagination(response.data.pagination || { page, limit: 20, total: response.data.items.length, totalPages: 1 });
    } catch (err) { setItems([]); setError(err?.message || "Migration history is unavailable."); }
    finally { setLoading(false); }
  }, [status, search]);

  useEffect(() => { loadHistory(1); }, [loadHistory]);

  const openDetails = async (id) => {
    try {
      const response = await apiRequest(`/migrations/history/${encodeURIComponent(id)}`);
      setSelected(response?.data || null);
    } catch (err) { setError(err?.message || "Unable to load migration details."); }
  };
  const statusClass = (value) => ({
    SUCCEEDED: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    RUNNING: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    FAILED: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
    CANCELLED: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  }[value] || "bg-muted text-muted-foreground");

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-[180px] flex-1 text-sm font-medium text-foreground">Search migration
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Plan ID, provider, error..." className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-foreground">Status
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 block rounded-xl border border-border bg-background px-3 py-2">
              <option value="">All statuses</option><option value="RUNNING">Running</option><option value="SUCCEEDED">Succeeded</option><option value="FAILED">Failed</option><option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <button type="button" onClick={() => loadHistory(1)} disabled={loading} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50">{loading ? "Loading..." : "Refresh"}</button>
        </div>
      </section>
      {error && <ErrorState message={error} onRetry={() => loadHistory(pagination.page)} />}
      <section className="overflow-hidden rounded-2xl border border-border bg-card/90 shadow-sm">
        <div className="flex items-center justify-between border-b border-border p-4"><div><h2 className="font-semibold text-foreground">Migration runs</h2><p className="mt-1 text-xs text-muted-foreground">{pagination.total} recorded runs · Supabase audit storage</p></div><span className="text-xs text-muted-foreground">Page {pagination.page} of {Math.max(1, pagination.totalPages)}</span></div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-left text-sm">
            <thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Run</th><th className="px-4 py-3">Source → Target</th><th className="px-4 py-3">Tables</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Started</th><th className="px-4 py-3">Action</th></tr></thead>
            <tbody className="divide-y divide-border/70">
              {items.map((item) => <tr key={item.id}><td className="px-4 py-3"><p className="font-medium text-foreground">{item.planId}</p><p className="text-xs text-muted-foreground">{item.id}</p></td><td className="px-4 py-3 text-muted-foreground">{item.sourceId} → {item.targetId}</td><td className="px-4 py-3 tabular-nums">{Array.isArray(item.selectedTables) ? item.selectedTables.length : 0}</td><td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(item.status)}`}>{item.status}</span></td><td className="px-4 py-3 text-xs text-muted-foreground">{item.startedAt ? new Date(item.startedAt).toLocaleString() : "—"}</td><td className="px-4 py-3"><button type="button" onClick={() => openDetails(item.id)} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted">Details</button></td></tr>)}
              {!loading && !items.length && <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">No migration history records found.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border p-4"><p className="text-xs text-muted-foreground">Showing {items.length} records</p><div className="flex gap-2"><button type="button" onClick={() => loadHistory(Math.max(1, pagination.page - 1))} disabled={loading || pagination.page <= 1} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-40">Previous</button><button type="button" onClick={() => loadHistory(Math.min(pagination.totalPages, pagination.page + 1))} disabled={loading || pagination.page >= pagination.totalPages} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-40">Next</button></div></div>
      </section>
      {selected && <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-foreground">Migration details</h2><p className="mt-1 text-xs text-muted-foreground">{selected.id}</p></div><button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted">Close</button></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><Metric label="Status" value={selected.status} /><Metric label="Rows read" value={Number(selected.report?.totalRowsRead || 0).toLocaleString()} /><Metric label="Rows inserted" value={Number(selected.report?.totalRowsInserted || 0).toLocaleString()} /></div><p className="mt-4 text-sm text-muted-foreground">Tables: {(selected.selectedTables || []).join(", ") || "—"}</p>{selected.errorCode && <p className="mt-2 text-sm text-rose-600">Error: {selected.errorCode} · {selected.errorMessage || "No additional message"}</p>}<pre className="mt-4 max-h-80 overflow-auto rounded-xl bg-muted p-3 text-xs text-foreground">{JSON.stringify(selected.report || selected.summary || {}, null, 2)}</pre></section>}
    </div>
  );
}
