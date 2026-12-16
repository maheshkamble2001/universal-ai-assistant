import { useCallback, useEffect, useMemo, useState } from "react";

import { apiRequest, buildQueryString } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

const PAGE_SIZE = 100;

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function StatusBadge({ status }) {
  const styles = status === "DONE"
    ? "bg-emerald-500/10 text-emerald-700"
    : status === "CANCELLED"
      ? "bg-rose-500/10 text-rose-700"
      : "bg-amber-500/10 text-amber-700 dark:text-amber-300";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles}`}>{status === "PENDING_APPROVAL" ? "PENDING" : status}</span>;
}

function Detail({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-sm text-foreground">{value || "—"}</p>
    </div>
  );
}

export default function ResourceCollectionRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [statusFilter, setStatusFilter] = useState("PENDING_APPROVAL");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const query = buildQueryString({ page: 1, limit: PAGE_SIZE });
        const result = await apiRequest(`/approvals${query}`, { signal: controller.signal });
        if (!result?.success) throw new Error(result?.message || "Unable to load resource collection requests.");
        setRequests((Array.isArray(result.data) ? result.data : []).filter((item) => item.requestType === "RESOURCE_COLLECTION"));
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || "Unable to load resource collection requests.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedRequest(null);
      return undefined;
    }
    const controller = new AbortController();
    async function loadDetails() {
      setDetailLoading(true);
      try {
        const result = await apiRequest(`/approvals/${encodeURIComponent(selectedId)}`, { signal: controller.signal });
        if (!result?.success) throw new Error(result?.message || "Unable to load request details.");
        setSelectedRequest(result.data);
      } catch (err) {
        if (!controller.signal.aborted) setActionError(err.message || "Unable to load request details.");
      } finally {
        if (!controller.signal.aborted) setDetailLoading(false);
      }
    }
    loadDetails();
    return () => controller.abort();
  }, [selectedId, refreshKey]);

  const visibleRequests = useMemo(
    () => requests.filter((request) => statusFilter === "ALL" || request.status === statusFilter),
    [requests, statusFilter],
  );

  async function updateStatus(status) {
    if (!selectedRequest || selectedRequest.requestType !== "RESOURCE_COLLECTION" || selectedRequest.status !== "PENDING_APPROVAL") return;
    setSaving(true);
    setActionError("");
    try {
      const result = await apiRequest(`/approvals/${encodeURIComponent(selectedRequest.requestId)}/resource-collection-status`, {
        method: "POST",
        body: { status },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to update resource collection request.");
      setSelectedRequest(result.data);
      refresh();
    } catch (err) {
      setActionError(err.message || "Unable to update resource collection request.");
    } finally {
      setSaving(false);
    }
  }

  const plan = selectedRequest?.plan || {};
  const action = selectedRequest?.action || {};
  const target = selectedRequest?.target || {};

  return (
    <AdminPageContainer>
      <PageHeader
        title="Resource Collection Requests"
        description="Review Aether's reusable resource collection requests and mark each request Done or Cancelled."
        actions={
          <button type="button" onClick={refresh} disabled={loading || saving} className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50">
            Refresh
          </button>
        }
      />

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">Collection workflow</p>
            <p className="mt-1 text-sm text-muted-foreground">Pending → Done or Cancelled. No resource verification or health testing is required here.</p>
          </div>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground">
            <option value="PENDING_APPROVAL">Pending</option>
            <option value="DONE">Done</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="ALL">All statuses</option>
          </select>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Pending</p><p className="mt-1 text-2xl font-semibold text-foreground">{requests.filter((item) => item.status === "PENDING_APPROVAL").length}</p></div>
          <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Done</p><p className="mt-1 text-2xl font-semibold text-emerald-700">{requests.filter((item) => item.status === "DONE").length}</p></div>
          <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Cancelled</p><p className="mt-1 text-2xl font-semibold text-rose-700">{requests.filter((item) => item.status === "CANCELLED").length}</p></div>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={refresh} />}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.9fr)]">
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="font-semibold text-foreground">Requests</h2>
            <span className="text-xs text-muted-foreground">{visibleRequests.length} shown</span>
          </div>
          {loading ? <LoadingState message="Loading resource collection requests..." /> : visibleRequests.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No resource collection requests found.</div>
          ) : (
            <div className="divide-y divide-muted">
              {visibleRequests.map((request) => {
                const name = request.action?.resourceName || request.action?.capability || request.target?.domain || "Resource request";
                return (
                  <button key={request.requestId} type="button" onClick={() => { setSelectedId(request.requestId); setActionError(""); }} className={`block w-full px-4 py-4 text-left transition-colors hover:bg-muted ${selectedId === request.requestId ? "bg-primary/10" : "bg-card"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{name}</span>
                      <StatusBadge status={request.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{request.action?.domain || request.target?.domain || "General resource"} · Requested by {request.requestedBy?.id || "—"}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{formatDate(request.createdAt)}</p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="min-w-0 rounded-xl border border-border bg-card">
          <div className="border-b border-border px-4 py-3"><h2 className="font-semibold text-foreground">Request details</h2></div>
          {!selectedId ? <div className="p-8 text-center text-sm text-muted-foreground">Select a resource request to view its details.</div> : detailLoading ? <LoadingState message="Loading request details..." /> : selectedRequest ? (
            <div className="space-y-5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="break-words font-semibold text-foreground">{action.resourceName || action.capability || target.domain}</h3>
                <StatusBadge status={selectedRequest.status} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Detail label="Resource domain" value={action.domain || target.domain} />
                <Detail label="Capability" value={action.capability} />
                <Detail label="Relevance" value={plan.relevance} />
                <Detail label="Priority" value={plan.priority} />
                <Detail label="Requested by" value={selectedRequest.requestedBy?.id} />
                <Detail label="Requested on" value={formatDate(selectedRequest.createdAt)} />
              </div>
              <Detail label="Description" value={plan.description || action.description} />
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Use cases</p>
                {Array.isArray(plan.useCases) && plan.useCases.length ? <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">{plan.useCases.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="text-sm text-muted-foreground">No use cases supplied.</p>}
              </div>
              <Detail label="Why this resource is requested" value={plan.objective || plan.reason} />
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Admin collection steps</p>
                {Array.isArray(plan.adminSteps) && plan.adminSteps.length ? <ol className="list-decimal space-y-1 pl-5 text-sm text-foreground">{plan.adminSteps.map((item, index) => <li key={index}>{item}</li>)}</ol> : <p className="text-sm text-muted-foreground">No additional steps supplied.</p>}
              </div>
              <p className="break-all font-mono text-xs text-muted-foreground">Request ID: {selectedRequest.requestId}</p>
              {selectedRequest.status === "PENDING_APPROVAL" && (
                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  <button type="button" onClick={() => updateStatus("DONE")} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{saving ? "Saving..." : "Mark as Done"}</button>
                  <button type="button" onClick={() => updateStatus("CANCELLED")} disabled={saving} className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">Cancel Request</button>
                </div>
              )}
              {actionError && <p role="alert" className="text-sm text-rose-600">{actionError}</p>}
            </div>
          ) : <div className="p-8 text-center text-sm text-muted-foreground">Request details unavailable.</div>}
        </section>
      </div>
    </AdminPageContainer>
  );
}
