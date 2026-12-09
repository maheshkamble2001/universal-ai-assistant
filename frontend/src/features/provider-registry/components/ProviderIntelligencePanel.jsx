import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";

const ENDPOINT = "/admin/ai-providers/intelligence";

function formatStatus(value) {
  return String(value || "UNKNOWN").replaceAll("_", " ");
}

function StatusPill({ value }) {
  const verified = value === "VERIFIED_CHANGE" || value === "VERIFIED_UNCHANGED";
  const rejected = value === "REJECTED";
  const className = verified
    ? "bg-emerald-500/10 text-emerald-700"
    : rejected
      ? "bg-red-500/10 text-red-700"
      : "bg-amber-500/10 text-amber-700";
  return <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${className}`}>{formatStatus(value)}</span>;
}

export default function ProviderIntelligencePanel() {
  const [status, setStatus] = useState(null);
  const [providers, setProviders] = useState([]);
  const [providerId, setProviderId] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [collecting, setCollecting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statusResult, providersResult] = await Promise.all([
        apiRequest(ENDPOINT + "/status"),
        apiRequest("/admin/ai-providers"),
      ]);
      if (!statusResult?.success) throw new Error(statusResult?.message || "Unable to load AI data intelligence status.");
      setStatus(statusResult.data);
      if (providersResult?.success && Array.isArray(providersResult.data)) setProviders(providersResult.data);
    } catch (err) {
      setError(err.message || "Unable to load AI data intelligence.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function collect() {
    setCollecting(true);
    setError("");
    setNotice("");
    setReport(null);
    try {
      const result = await apiRequest(ENDPOINT + "/collect", {
        method: "POST",
        body: providerId ? { providerId } : {},
      });
      if (!result?.success) throw new Error(result?.message || "Provider data collection failed.");
      setReport(result.data);
      setNotice("Collection completed. Unverified findings remain pending review; nothing was written to the database.");
    } catch (err) {
      setError(err.message || "Provider data collection failed.");
    } finally {
      setCollecting(false);
    }
  }

  const counts = report?.counts || {};
  const summary = [
    { key: "VERIFIED_CHANGE", label: "Verified changes" },
    { key: "VERIFIED_UNCHANGED", label: "Verified unchanged" },
    { key: "NEEDS_REVIEW", label: "Needs review" },
    { key: "REJECTED", label: "Rejected" },
  ];

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">AI Management / Providers</p>
          <h2 className="mt-1 text-lg font-semibold">AI Data Intelligence</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Collect provider and model metadata, validate records, and prepare verification findings for review.</p>
        </div>
        <button type="button" onClick={load} disabled={loading || collecting} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">Refresh status</button>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700">{notice}</div>}

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-sm font-medium">Collection source</p>
          {loading ? <p className="mt-1 text-xs text-muted-foreground">Loading source status...</p> : (status?.sources || []).length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {status.sources.map((source) => <span key={source.id} className="rounded-full bg-muted px-2.5 py-1 text-xs">{source.id} · {source.configured ? "Ready" : "Unavailable"}</span>)}
            </div>
          ) : <p className="mt-1 text-xs text-muted-foreground">No collection sources are configured.</p>}
          <p className="mt-2 text-xs text-muted-foreground">Verification: independent verifier required · Persistence: proposal only</p>
        </div>
        <div className="flex min-w-56 flex-col justify-end gap-2">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="provider-intelligence-filter">Provider filter</label>
          <select id="provider-intelligence-filter" value={providerId} onChange={(event) => setProviderId(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
            <option value="">All providers</option>
            {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
          </select>
          <button type="button" onClick={collect} disabled={loading || collecting || !status?.sources?.length} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{collecting ? "Collecting..." : "Collect & Verify Data"}</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {summary.map((item) => <div key={item.key} className="rounded-xl bg-muted/60 p-3"><p className="text-xs text-muted-foreground">{item.label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{counts[item.key] || 0}</p></div>)}
      </div>

      {report && <>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div><h3 className="font-semibold">Collection report</h3><p className="text-xs text-muted-foreground">Started {new Date(report.startedAt).toLocaleString()} · Completed {new Date(report.completedAt).toLocaleString()}</p></div>
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs">Persistence: {report.persistence}</span>
        </div>
        <div className="space-y-2">
          {(report.sources || []).map((source) => <div key={source.sourceId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm"><span className="font-medium">{source.sourceId}</span><span className="text-xs text-muted-foreground">{source.collectedCount} records collected{source.error ? ` · ${source.error.message}` : ""}</span></div>)}
        </div>
        {report.findings?.length ? <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-3 py-2">Provider / Record</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Verification</th><th className="px-3 py-2">Source</th></tr></thead>
            <tbody>{report.findings.map((finding, index) => <tr key={finding.record ? finding.record.providerId + ":" + finding.record.key + ":" + index : "finding-" + index} className="border-t border-border align-top">
              <td className="px-3 py-3"><p className="font-medium">{finding.record?.providerId || finding.sourceId || "Unknown"}</p><p className="mt-1 text-xs text-muted-foreground">{finding.record?.key || finding.errors?.join(" ")}</p></td>
              <td className="px-3 py-3"><StatusPill value={finding.status} /></td>
              <td className="px-3 py-3 text-xs text-muted-foreground">{finding.verification?.reason || (finding.verification?.verified ? "Verified" : "Verification pending")}</td>
              <td className="max-w-xs break-all px-3 py-3 text-xs"><a className="text-primary underline" href={finding.record?.sourceUrl} target="_blank" rel="noreferrer">{finding.record?.sourceUrl || "Unavailable"}</a></td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No records were returned by the configured source.</p>}
      </>}
    </section>
  );
}
