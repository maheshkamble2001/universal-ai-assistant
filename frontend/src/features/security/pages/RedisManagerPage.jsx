import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

function formatBytes(value) {
  if (!Number.isFinite(Number(value))) return "—";
  const bytes = Number(value);
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function formatDuration(value) {
  if (!Number.isFinite(Number(value))) return "—";
  const seconds = Number(value);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function Metric({ label, value, hint }) {
  return <article className="rounded-xl border border-border bg-card p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value ?? "—"}</p>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</article>;
}

export default function RedisManagerPage() {
  const [health, setHealth] = useState(null);
  const [queueHealth, setQueueHealth] = useState(null);
  const [queueError, setQueueError] = useState("");
  const [queueLoading, setQueueLoading] = useState(false);
  const [cacheHealth, setCacheHealth] = useState(null);
  const [cacheError, setCacheError] = useState("");
  const [cacheLoading, setCacheLoading] = useState(false);
  const [workerHealth, setWorkerHealth] = useState(null);
  const [workerError, setWorkerError] = useState("");
  const [workerLoading, setWorkerLoading] = useState(false);
  const [recentJobs, setRecentJobs] = useState([]);
  const [jobsError, setJobsError] = useState("");
  const [jobsLoading, setJobsLoading] = useState(false);
  const [authSessions, setAuthSessions] = useState(null);
  const [authSessionsError, setAuthSessionsError] = useState("");
  const [authSessionsLoading, setAuthSessionsLoading] = useState(false);
  const [cryptoSessions, setCryptoSessions] = useState(null);
  const [cryptoSessionsError, setCryptoSessionsError] = useState("");
  const [cryptoSessionsLoading, setCryptoSessionsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/admin/infrastructure/redis");
      if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load Redis status.");
      setHealth(result.data);
    } catch (err) {
      setError(err.message || "Unable to load Redis status.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadQueueHealth = useCallback(async () => {
    setQueueLoading(true);
    setQueueError("");
    try {
      const result = await apiRequest("/admin/infrastructure/queues");
      if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load queue metrics.");
      setQueueHealth(result.data);
    } catch (err) {
      setQueueError(err.message || "Queue metrics are unavailable.");
    } finally {
      setQueueLoading(false);
    }
  }, []);

  const loadCacheHealth = useCallback(async () => {
    setCacheLoading(true); setCacheError("");
    try {
      const result = await apiRequest("/admin/infrastructure/cache");
      if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load cache metrics.");
      setCacheHealth(result.data);
    } catch (err) { setCacheError(err.message || "Cache metrics are unavailable."); }
    finally { setCacheLoading(false); }
  }, []);
  const loadWorkerHealth = useCallback(async () => {
    setWorkerLoading(true); setWorkerError("");
    try {
      const result = await apiRequest("/admin/infrastructure/workers");
      if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load worker status.");
      setWorkerHealth(result.data);
    } catch (err) { setWorkerError(err.message || "Worker status is unavailable."); }
    finally { setWorkerLoading(false); }
  }, []);
  const loadRecentJobs = useCallback(async () => {
    setJobsLoading(true); setJobsError("");
    try {
      const result = await apiRequest("/admin/infrastructure/jobs?limit=20");
      if (!result?.success || !Array.isArray(result.data?.jobs)) throw new Error(result?.message || "Unable to load recent jobs.");
      setRecentJobs(result.data.jobs);
    } catch (err) { setJobsError(err.message || "Recent job history is unavailable."); }
    finally { setJobsLoading(false); }
  }, []);
  const loadAuthSessions = useCallback(async () => {
    setAuthSessionsLoading(true); setAuthSessionsError("");
    try { const result = await apiRequest("/admin/infrastructure/auth-sessions"); if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load authentication session metrics."); setAuthSessions(result.data); }
    catch (err) { setAuthSessionsError(err.message || "Authentication session metrics are unavailable."); }
    finally { setAuthSessionsLoading(false); }
  }, []);
  const loadCryptoSessions = useCallback(async () => {
    setCryptoSessionsLoading(true); setCryptoSessionsError("");
    try { const result = await apiRequest("/admin/infrastructure/encryption-sessions"); if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load encryption session metrics."); setCryptoSessions(result.data); }
    catch (err) { setCryptoSessionsError(err.message || "Encryption session metrics are unavailable."); }
    finally { setCryptoSessionsLoading(false); }
  }, []);
  useEffect(() => { loadHealth(); loadQueueHealth(); loadCacheHealth(); loadWorkerHealth(); loadRecentJobs(); loadAuthSessions(); loadCryptoSessions(); }, [loadHealth, loadQueueHealth, loadCacheHealth, loadWorkerHealth, loadRecentJobs, loadAuthSessions, loadCryptoSessions]);

  const connected = health?.status === "CONNECTED";
  return (
    <AdminPageContainer>
      <PageHeader title="Redis Manager" description="Monitor the Redis connection used by encrypted sessions, authentication sessions, caching and background processing." actions={<button type="button" onClick={() => { loadHealth(); loadQueueHealth(); loadCacheHealth(); loadWorkerHealth(); loadRecentJobs(); loadAuthSessions(); loadCryptoSessions(); }} disabled={loading || queueLoading || cacheLoading || workerLoading || jobsLoading || authSessionsLoading || cryptoSessionsLoading} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50">Refresh metrics</button>} />
      {error && <ErrorState message={error} onRetry={loadHealth} />}
      {loading ? <LoadingState message="Collecting Redis metrics..." /> : health ? (
        <>
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold text-foreground">Redis connection</h2><p className="mt-1 text-sm text-muted-foreground">Live point-in-time status from the backend Redis client.</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${connected ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>{health.status || "UNKNOWN"}</span></div>
            {health.message && <p className="mt-3 text-sm text-muted-foreground">{health.message}</p>}
            <div className="mt-5 grid gap-3 grid-cols-2 xl:grid-cols-4">
              <Metric label="Redis version" value={health.version || "—"} />
              <Metric label="Mode" value={health.mode || "—"} />
              <Metric label="Connected clients" value={health.connectedClients} />
              <Metric label="Database keys" value={health.databaseSize} />
              <Metric label="Memory used" value={formatBytes(health.memoryUsedBytes)} hint={health.memoryPeakBytes == null ? undefined : `Peak ${formatBytes(health.memoryPeakBytes)}`} />
              <Metric label="Redis uptime" value={formatDuration(health.uptimeSeconds)} />
              <Metric label="Keyspace databases" value={health.keyspace?.length ?? 0} />
              <Metric label="Last checked" value={health.checkedAt ? new Date(health.checkedAt).toLocaleTimeString() : "—"} />
            </div>
          </section>
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="border-b border-border p-5"><h2 className="font-semibold text-foreground">Keyspace summary</h2><p className="mt-1 text-sm text-muted-foreground">Database-level key counts and expiry information. Key names and session values are never exposed.</p></div>
            {!health.keyspace?.length ? <p className="p-6 text-sm text-muted-foreground">No keyspace information is currently available.</p> : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">Database</th><th className="px-5 py-3">Keys</th><th className="px-5 py-3">Expires</th><th className="px-5 py-3">Average TTL</th></tr></thead><tbody className="divide-y divide-border">{health.keyspace.map((entry) => <tr key={entry.database}><td className="px-5 py-3 font-medium text-foreground">{entry.database}</td><td className="px-5 py-3 tabular-nums text-foreground">{entry.keys ?? "—"}</td><td className="px-5 py-3 tabular-nums text-foreground">{entry.expires ?? "—"}</td><td className="px-5 py-3 tabular-nums text-foreground">{entry.avg_ttl == null ? "—" : `${entry.avg_ttl} ms`}</td></tr>)}</tbody></table></div>}
          </section>
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-5">
              <div><h2 className="font-semibold text-foreground">Background queues</h2><p className="mt-1 text-sm text-muted-foreground">BullMQ job counts for export and heavy-task queues.</p></div>
              <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${queueHealth?.status === "CONNECTED" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>{queueLoading ? "CHECKING" : queueHealth?.status || "UNAVAILABLE"}</span>
            </div>
            {queueError ? <p className="p-5 text-sm text-amber-700 dark:text-amber-300">{queueError}</p> : null}
            {queueHealth?.message ? <p className="p-5 text-sm text-muted-foreground">{queueHealth.message}</p> : null}
            {queueHealth?.queues && Object.keys(queueHealth.queues).length ? <div className="grid gap-3 p-5 md:grid-cols-2">{Object.entries(queueHealth.queues).map(([key, queue]) => <article key={key} className="rounded-xl border border-border bg-background p-4"><h3 className="font-semibold capitalize text-foreground">{key.replace(/([A-Z])/g, " $1")}</h3><p className="mt-1 break-all text-xs text-muted-foreground">{queue.name}</p><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{["wait","active","delayed","failed","completed","paused"].map(state => <div key={state} className="rounded-lg bg-muted/60 p-3"><p className="text-xs capitalize text-muted-foreground">{state}</p><p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{queue.counts?.[state] ?? 0}</p></div>)}</div></article>)}</div> : !queueError && !queueLoading ? <p className="p-5 text-sm text-muted-foreground">No queue runtime metrics are currently available.</p> : null}
            <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">Snapshot: {queueHealth?.checkedAt ? new Date(queueHealth.checkedAt).toLocaleString() : "Not available"}. This page is read-only; jobs cannot be deleted or retried from this monitor.</p>
          </section>
                    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5"><div><h2 className="font-semibold text-foreground">Application cache</h2><p className="mt-1 text-sm text-muted-foreground">Cache namespace usage and Redis hit/miss statistics.</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${cacheHealth?.status === "CONNECTED" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>{cacheLoading ? "CHECKING" : cacheHealth?.status || "UNAVAILABLE"}</span></div>
            {cacheError ? <p className="p-5 text-sm text-amber-700 dark:text-amber-300">{cacheError}</p> : null}
            {cacheHealth?.metrics ? <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 xl:grid-cols-5">
              <Metric label="Namespace keys" value={cacheHealth.metrics.namespaceKeys} /><Metric label="Hit rate" value={cacheHealth.metrics.hitRatePercent == null ? "—" : `${cacheHealth.metrics.hitRatePercent}%`} /><Metric label="Keyspace hits" value={cacheHealth.metrics.keyspaceHits} /><Metric label="Keyspace misses" value={cacheHealth.metrics.keyspaceMisses} /><Metric label="Evicted keys" value={cacheHealth.metrics.evictedKeys} /><Metric label="Expired keys" value={cacheHealth.metrics.expiredKeys} /><Metric label="Redis memory" value={formatBytes(cacheHealth.memoryUsedBytes)} /><Metric label="Cache snapshot" value={cacheHealth.checkedAt ? new Date(cacheHealth.checkedAt).toLocaleTimeString() : "—"} />
            </div> : !cacheLoading && !cacheError ? <p className="p-5 text-sm text-muted-foreground">Cache metrics are not currently available.</p> : null}
            <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">Statistics are read-only. Cache keys and stored values are not exposed in this dashboard.</p>
          </section>
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5"><div><h2 className="font-semibold text-foreground">Worker processes</h2><p className="mt-1 text-sm text-muted-foreground">Runtime status and concurrency for each BullMQ worker.</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${workerHealth?.status === "CONNECTED" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>{workerLoading ? "CHECKING" : workerHealth?.status || "UNAVAILABLE"}</span></div>
            {workerError ? <p className="p-5 text-sm text-amber-700 dark:text-amber-300">{workerError}</p> : null}
            {workerHealth?.workers && Object.keys(workerHealth.workers).length ? <div className="grid gap-3 p-5 md:grid-cols-2">{Object.entries(workerHealth.workers).map(([key, worker]) => <article key={key} className="rounded-xl border border-border bg-background p-4"><h3 className="font-semibold capitalize text-foreground">{key.replace(/([A-Z])/g, " $1")}</h3><p className="mt-2 text-sm text-muted-foreground">{worker.name}</p><div className="mt-4 grid grid-cols-2 gap-3"><Metric label="Running" value={worker.running ? "Yes" : "No"} /><Metric label="Concurrency" value={worker.concurrency} /><Metric label="Paused" value={worker.paused ? "Yes" : "No"} /><Metric label="Closing" value={worker.closing ? "Yes" : "No"} /></div></article>)}</div> : !workerError && !workerLoading ? <p className="p-5 text-sm text-muted-foreground">Worker process metrics are not available.</p> : null}
            <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">Worker status is read-only. Job payloads and session data are not exposed.</p>
          </section>
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5"><div><h2 className="font-semibold text-foreground">Recent background jobs</h2><p className="mt-1 text-sm text-muted-foreground">Latest 20 jobs across export and heavy-task queues.</p></div><button type="button" onClick={loadRecentJobs} disabled={jobsLoading} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50">{jobsLoading ? "Refreshing..." : "Refresh jobs"}</button></div>
            {jobsError ? <p className="p-5 text-sm text-amber-700 dark:text-amber-300">{jobsError}</p> : null}
            {!jobsError && !recentJobs.length && !jobsLoading ? <p className="p-5 text-sm text-muted-foreground">No recent background jobs.</p> : null}
            {recentJobs.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">Job</th><th className="px-5 py-3">Queue</th><th className="px-5 py-3">State</th><th className="px-5 py-3">Progress</th><th className="px-5 py-3">Attempts</th><th className="px-5 py-3">Created</th></tr></thead><tbody className="divide-y divide-border">{recentJobs.map(job => <tr key={`${job.queue}-${job.id}`}><td className="px-5 py-3"><p className="font-medium text-foreground">{job.name}</p><p className="text-xs text-muted-foreground">{job.id}</p>{job.failedReason ? <p className="mt-1 max-w-xs text-xs text-red-600 dark:text-red-400">{job.failedReason}</p> : null}</td><td className="px-5 py-3 text-foreground">{job.queue}</td><td className="px-5 py-3"><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold capitalize text-foreground">{job.state}</span></td><td className="px-5 py-3 tabular-nums text-foreground">{job.progress == null ? "—" : `${job.progress}%`}</td><td className="px-5 py-3 tabular-nums text-foreground">{job.attemptsMade}</td><td className="px-5 py-3 text-xs text-muted-foreground">{job.timestamp ? new Date(job.timestamp).toLocaleString() : "—"}</td></tr>)}</tbody></table></div> : null}
            <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">Only job metadata is displayed; job input and result payloads are intentionally hidden.</p>
          </section>
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="border-b border-border p-5"><h2 className="font-semibold text-foreground">Session monitoring</h2><p className="mt-1 text-sm text-muted-foreground">Aggregate session counts only. Session identifiers, tokens and encryption keys are never returned.</p></div>
            <div className="grid gap-4 p-5 xl:grid-cols-2">
              <article className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center justify-between gap-2"><h3 className="font-semibold text-foreground">Authentication sessions</h3><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-foreground">{authSessionsLoading ? "CHECKING" : authSessions?.status || "UNKNOWN"}</span></div>
                {authSessionsError ? <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">{authSessionsError}</p> : null}
                <div className="mt-4 grid grid-cols-2 gap-3"><Metric label="Database active" value={authSessions?.databaseActiveSessions} /><Metric label="Redis active" value={authSessions?.redisActiveSessions} /></div>
                <p className="mt-3 text-xs text-muted-foreground">Neon stores the authoritative active session records; Redis stores session runtime data.</p>
                <button type="button" onClick={loadAuthSessions} disabled={authSessionsLoading} className="mt-3 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50">{authSessionsLoading ? "Refreshing..." : "Refresh sessions"}</button>
              </article>
              <article className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center justify-between gap-2"><h3 className="font-semibold text-foreground">ECDH encryption sessions</h3><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-foreground">{cryptoSessionsLoading ? "CHECKING" : cryptoSessions?.status || "UNKNOWN"}</span></div>
                {cryptoSessionsError ? <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">{cryptoSessionsError}</p> : null}
                <div className="mt-4 grid grid-cols-2 gap-3"><Metric label="Active sessions" value={cryptoSessions?.activeSessions} /><Metric label="Maximum sessions" value={cryptoSessions?.maximumSessions} /><Metric label="Session TTL" value={cryptoSessions?.ttlLimitMs == null ? "—" : `${Math.round(cryptoSessions.ttlLimitMs / 1000)} sec`} /><Metric label="Checked at" value={cryptoSessions?.checkedAt ? new Date(cryptoSessions.checkedAt).toLocaleTimeString() : "—"} /></div>
                <p className="mt-3 text-xs text-muted-foreground">Only live session counts and expiry policy are visible; shared secrets are never exposed.</p>
                <button type="button" onClick={loadCryptoSessions} disabled={cryptoSessionsLoading} className="mt-3 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50">{cryptoSessionsLoading ? "Refreshing..." : "Refresh sessions"}</button>
              </article>
            </div>
          </section>
<section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="font-semibold text-foreground">Redis responsibilities</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{["Authentication session store","Encrypted transport sessions","Application cache","Background queues and workers"].map(label => <div key={label} className="rounded-xl border border-border bg-background p-3 text-sm font-medium text-foreground">{label}</div>)}</div>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">Queue, worker, cache and aggregate session metrics are read-only. Session identifiers, tokens, key material and job payloads are intentionally excluded.</p>
          </section>
        </>
      ) : null}
    </AdminPageContainer>
  );
}
