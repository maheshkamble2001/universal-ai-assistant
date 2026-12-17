import { useCallback, useEffect, useState } from "react";

import { apiRequest, buildQueryString } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

const PAGE_SIZE = 10;

const statusOptions = [
  { value: "", label: "All statuses" },
  { value: "PENDING_APPROVAL", label: "Pending approval" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "EXPIRED", label: "Expired" },
  { value: "INVALIDATED", label: "Invalidated" },
  { value: "EXECUTION_AUTHORIZED", label: "Execution authorized" },
  { value: "EXECUTING", label: "Executing" },
  { value: "SUCCEEDED", label: "Succeeded" },
  { value: "FAILED", label: "Failed" },
  { value: "CANCELLED", label: "Cancelled" },
];

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString();
}

function statusClass(status) {
  if (status === "APPROVED" || status === "SUCCEEDED") {
    return "bg-emerald-500/10 text-emerald-700";
  }

  if (status === "REJECTED" || status === "FAILED" || status === "INVALIDATED") {
    return "bg-rose-500/10 text-rose-700";
  }

  if (status === "PENDING_APPROVAL" || status === "EXECUTING") {
    return "bg-amber-500/10 text-amber-600 dark:text-amber-300";
  }

  return "bg-muted text-foreground";
}

function DetailBlock({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div className="mt-1 break-words text-sm text-foreground">{value || "—"}</div>
    </div>
  );
}

export default function ApprovalsPage() {
  const [requests, setRequests] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [events, setEvents] = useState([]);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [deciding, setDeciding] = useState(false);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [actionError, setActionError] = useState("");
  const [scopeManifestText, setScopeManifestText] = useState("");
  const [scopeSubmitting, setScopeSubmitting] = useState(false);
  const [scopeNotice, setScopeNotice] = useState("");
  const [patchExecutionId, setPatchExecutionId] = useState("");
  const [patchReviewResult, setPatchReviewResult] = useState(null);
  const [patchReviewLoading, setPatchReviewLoading] = useState(false);
  const [testEvidenceCommand, setTestEvidenceCommand] = useState("");
  const [testEvidenceOutcome, setTestEvidenceOutcome] = useState("PASS");
  const [testEvidenceSummary, setTestEvidenceSummary] = useState("");
  const [testEvidenceSubmitting, setTestEvidenceSubmitting] = useState(false);
  const [testEvidenceResult, setTestEvidenceResult] = useState(null);
  const [finalizationLoading, setFinalizationLoading] = useState(false);
  const [finalizationBundle, setFinalizationBundle] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => {
    setRefreshKey((current) => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadRequests() {
      setLoading(true);
      setError("");

      try {
        const query = buildQueryString({
          status,
          page,
          limit: PAGE_SIZE,
        });
        const result = await apiRequest(`/approvals${query}`, {
          signal: controller.signal,
        });

        if (!result?.success) {
          throw new Error(result?.message || "Unable to load approval requests.");
        }

        setRequests((Array.isArray(result.data) ? result.data : []).filter((item) => item.requestType !== "RESOURCE_COLLECTION"));
        setPagination(result.pagination || {
          page,
          limit: PAGE_SIZE,
          total: 0,
          totalPages: 0,
        });
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message || "Unable to load approval requests.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadRequests();

    return () => controller.abort();
  }, [status, page, refreshKey]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedRequest(null);
      setEvents([]);
      return undefined;
    }

    const controller = new AbortController();

    async function loadDetails() {
      setDetailLoading(true);
      setDetailError("");

      try {
        const [requestResult, eventResult] = await Promise.all([
          apiRequest(`/approvals/${encodeURIComponent(selectedId)}`, {
            signal: controller.signal,
          }),
          apiRequest(`/approvals/${encodeURIComponent(selectedId)}/events`, {
            signal: controller.signal,
          }),
        ]);

        if (!requestResult?.success || !eventResult?.success) {
          throw new Error("Unable to load approval details.");
        }

        setSelectedRequest(requestResult.data);
        setEvents(Array.isArray(eventResult.data) ? eventResult.data : []);
      } catch (err) {
        if (!controller.signal.aborted) {
          setDetailError(err.message || "Unable to load approval details.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setDetailLoading(false);
        }
      }
    }

    loadDetails();

    return () => controller.abort();
  }, [selectedId, refreshKey]);

  async function handleDecision(decision) {
    if (!selectedRequest || selectedRequest.status !== "PENDING_APPROVAL") {
      return;
    }

    if (decision === "REJECT" && !reason.trim()) {
      setActionError("Enter a reason before rejecting this request.");
      return;
    }

    setDeciding(true);
    setActionError("");

    try {
      const result = await apiRequest(
        `/approvals/${encodeURIComponent(selectedRequest.requestId)}/decision`,
        {
          method: "POST",
          body: {
            decision,
            reason: reason.trim(),
          },
        },
      );

      if (!result?.success) {
        throw new Error(result?.message || "Unable to update approval decision.");
      }

      setReason("");
      refresh();
    } catch (err) {
      setActionError(err.message || "Unable to update approval decision.");
    } finally {
      setDeciding(false);
    }
  }

  async function handlePatchReview() {
    if (!selectedRequest || selectedRequest.requestType !== "AETHER_CHANGE_SCOPE" || selectedRequest.status !== "APPROVED" || !patchExecutionId.trim()) return;
    setPatchReviewLoading(true);
    setPatchReviewResult(null);
    setActionError("");
    try {
      const result = await apiRequest(`/task-collections/aether/implementations/${encodeURIComponent(selectedRequest.target?.id)}/patch-review`, {
        method: "POST",
        body: { recommendationId: selectedRequest.target?.recommendationId, executionId: Number(patchExecutionId) },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to validate the Aether patch.");
      setPatchReviewResult(result.data);
      refresh();
    } catch (err) {
      setActionError(err.message || "Patch review failed.");
    } finally {
      setPatchReviewLoading(false);
    }
  }

  async function handleFinalizationPreview() {
    if (!selectedRequest || selectedRequest.requestType !== "AETHER_PATCH_REVIEW" || selectedRequest.status !== "APPROVED") return;
    setFinalizationLoading(true);
    setFinalizationBundle(null);
    setActionError("");
    try {
      const query = new URLSearchParams({
        recommendationId: selectedRequest.target?.recommendationId || "",
        executionId: String(selectedRequest.target?.executionId || ""),
      });
      const result = await apiRequest(\`/task-collections/aether/implementations/\${encodeURIComponent(selectedRequest.target?.id)}/finalization?\${query.toString()}\`);
      if (!result?.success) throw new Error(result?.message || "Unable to prepare the finalization bundle.");
      setFinalizationBundle(result.data);
    } catch (err) {
      setActionError(err.message || "Finalization preview failed.");
    } finally {
      setFinalizationLoading(false);
    }
  }

  async function handleTestEvidenceSubmit() {
    if (!selectedRequest || selectedRequest.requestType !== "AETHER_CHANGE_SCOPE" || !patchReviewResult?.patchHash || !testEvidenceCommand.trim() || !testEvidenceSummary.trim()) return;
    setTestEvidenceSubmitting(true);
    setTestEvidenceResult(null);
    setActionError("");
    try {
      const result = await apiRequest(`/task-collections/aether/implementations/${encodeURIComponent(selectedRequest.target?.id)}/test-evidence`, {
        method: "POST",
        body: {
          recommendationId: selectedRequest.target?.recommendationId,
          executionId: Number(patchExecutionId),
          patchHash: patchReviewResult.patchHash,
          command: testEvidenceCommand,
          outcome: testEvidenceOutcome,
          evidenceSummary: testEvidenceSummary,
        },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to submit test evidence.");
      setTestEvidenceResult(result.data);
      refresh();
    } catch (err) {
      setActionError(err.message || "Test evidence submission failed.");
    } finally {
      setTestEvidenceSubmitting(false);
    }
  }

  async function handleChangeScopeSubmit() {
    if (!selectedRequest || selectedRequest.requestType !== "AETHER_IMPLEMENTATION" || selectedRequest.status !== "APPROVED") return;
    let scopeManifest;
    try {
      scopeManifest = JSON.parse(scopeManifestText);
    } catch {
      setScopeNotice("Change scope must be valid JSON. Correct the manifest and try again.");
      return;
    }
    setScopeSubmitting(true);
    setScopeNotice("");
    setActionError("");
    try {
      const result = await apiRequest(`/task-collections/aether/implementations/${encodeURIComponent(selectedRequest.target?.id)}/change-scope`, {
        method: "POST",
        body: { recommendationId: selectedRequest.target?.recommendationId, scopeManifest },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to submit the Aether change scope.");
      setScopeManifestText("");
      setScopeNotice("Change scope submitted. Implementation remains blocked until the separate AETHER_CHANGE_SCOPE request is approved.");
      refresh();
    } catch (err) {
      setScopeNotice(err.message || "Change scope submission failed.");
    } finally {
      setScopeSubmitting(false);
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title="Approval Center"
        description="Review protected actions requested by users and AI workflows."
        actions={
          <button
            type="button"
            onClick={refresh}
            disabled={loading || deciding}
            className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
          >
            Refresh
          </button>
        }
      />

      <section className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
        <p className="text-sm font-semibold text-amber-600 dark:text-amber-300">
          Approval does not execute an operation.
        </p>
        <p className="mt-1 text-sm text-amber-600 dark:text-amber-300">
          Approved requests must pass a separate execution-time authorization check. This screen cannot install software or run system commands.
        </p>
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <label
          htmlFor="approvalStatus"
          className="mb-2 block text-sm font-medium text-foreground"
        >
          Filter by status
        </label>
        <select
          id="approvalStatus"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
            setSelectedId("");
          }}
          className="w-full max-w-sm rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary/100 focus:ring-2 focus:ring-primary/15"
        >
          {statusOptions.map((option) => (
            <option key={option.value || "all"} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </section>

      {error && <ErrorState message={error} onRetry={refresh} />}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="font-semibold text-foreground">Approval requests</h2>
            <span className="text-xs text-muted-foreground">
              {pagination.total || 0} total
            </span>
          </div>

          {loading ? (
            <LoadingState message="Loading approval requests..." />
          ) : !error && requests.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No approval requests found.
            </div>
          ) : (
            <div className="divide-y divide-muted">
              {requests.map((request) => (
                <button
                  type="button"
                  key={request.requestId}
                  onClick={() => {
                    setSelectedId(request.requestId);
                    setActionError("");
                    setReason("");
                  }}
                  className={`block w-full px-4 py-4 text-left transition-colors hover:bg-muted ${
                    selectedId === request.requestId ? "bg-primary/10" : "bg-card"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-foreground">{request.target?.title || request.action?.title || request.requestType}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{request.requestType}</span>
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(request.status)}`}>
                      {request.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>Risk: {request.riskLevel}</span>
                    <span>Requester: {request.requestedBy?.id || "—"}</span>
                    <span>{formatDate(request.createdAt)}</span>
                  </div>
                  <p className="mt-2 truncate font-mono text-xs text-muted-foreground">
                    {request.requestId}
                  </p>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border px-4 py-3">
            <span className="text-xs text-muted-foreground">
              Page {pagination.page || page} of {pagination.totalPages || 0}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={loading || page <= 1}
                className="rounded-lg border border-border px-3 py-1.5 text-sm text-foreground disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={loading || page >= (pagination.totalPages || 0)}
                className="rounded-lg border border-border px-3 py-1.5 text-sm text-foreground disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-border bg-card">
          <div className="border-b border-border px-4 py-3">
            <h2 className="font-semibold text-foreground">Request details</h2>
          </div>

          {!selectedId ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Select a request to review its details and audit history.
            </div>
          ) : detailLoading ? (
            <LoadingState message="Loading request details..." />
          ) : detailError ? (
            <div className="p-4">
              <ErrorState message={detailError} onRetry={refresh} />
            </div>
          ) : selectedRequest ? (
            <div className="space-y-5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="break-all font-mono text-xs text-muted-foreground">
                  {selectedRequest.requestId}
                </span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(selectedRequest.status)}`}>
                  {selectedRequest.status.replaceAll("_", " ")}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <DetailBlock label="Request type" value={selectedRequest.requestType} />
                <DetailBlock label="Risk level" value={selectedRequest.riskLevel} />
                <DetailBlock label="Requested by" value={`${selectedRequest.requestedBy?.type || "—"} / ${selectedRequest.requestedBy?.id || "—"}`} />
                <DetailBlock label="Plan version" value={selectedRequest.planVersion} />
                <DetailBlock label="Created" value={formatDate(selectedRequest.createdAt)} />
                <DetailBlock label="Expires" value={formatDate(selectedRequest.expiresAt)} />
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Action and target
                </p>
                <pre className="max-h-48 overflow-auto rounded-lg bg-muted p-3 text-xs text-foreground">
                  {JSON.stringify({
                    target: selectedRequest.target,
                    action: selectedRequest.action,
                  }, null, 2)}
                </pre>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Exact proposed plan
                </p>
                <pre className="max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs text-foreground">
                  {JSON.stringify(selectedRequest.plan, null, 2)}
                </pre>
                <p className="mt-2 break-all font-mono text-xs text-muted-foreground">
                  SHA-256: {selectedRequest.planHash}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Required permissions
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedRequest.requiredPermissions.map((permission) => (
                    <span key={permission} className="rounded-md bg-muted px-2 py-1 text-xs text-foreground">
                      {permission}
                    </span>
                  ))}
                </div>
              </div>

              {selectedRequest.requestType === "AETHER_PATCH_REVIEW" && (
                <div className="space-y-3 rounded-xl border border-border p-3">
                  <h3 className="text-sm font-semibold text-foreground">Aether generated patch</h3>
                  <p className="text-xs text-muted-foreground">Patch SHA-256: {selectedRequest.plan?.patchHash}</p>
                  <p className="text-xs text-muted-foreground">Required tests: {(selectedRequest.plan?.requiredTests || []).join(", ") || "None listed"}</p>
                  <pre className="max-h-[32rem] overflow-auto rounded-lg bg-muted p-3 text-xs text-foreground">{selectedRequest.plan?.patch || "Patch content unavailable."}</pre>
                  <p className="text-xs text-amber-700">Approval is blocked until every required command has a separately approved PASS evidence request for this exact patch hash.</p>
                </div>
              )}

              {selectedRequest.requestType === "AETHER_PATCH_REVIEW" && selectedRequest.status === "APPROVED" && (
                <div className="space-y-3 rounded-xl border border-border p-3">
                  <h3 className="text-sm font-semibold text-foreground">Finalization & manual application package</h3>
                  <p className="text-xs text-muted-foreground">Prepare the final patch package only after the patch and all required PASS evidence requests are approved.</p>
                  <button type="button" onClick={handleFinalizationPreview} disabled={finalizationLoading} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground disabled:opacity-50">
                    {finalizationLoading ? "Preparing package..." : "Prepare finalization package"}
                  </button>
                  {finalizationBundle && (
                    <div className="space-y-3">
                      <p role="status" className="text-sm font-semibold text-emerald-700">Ready for manual application · {finalizationBundle.files?.length || 0} file(s)</p>
                      <p className="break-all text-xs text-muted-foreground">Patch SHA-256: {finalizationBundle.patchHash}</p>
                      <div>
                        <h4 className="text-xs font-semibold uppercase text-muted-foreground">Changed files</h4>
                        <ul className="list-disc pl-5 text-sm">{(finalizationBundle.files || []).map(file => <li key={file.path}>{file.operation}: {file.path}</li>)}</ul>
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold uppercase text-muted-foreground">Approved test evidence</h4>
                        <ul className="list-disc pl-5 text-sm">{(finalizationBundle.approvedTestEvidence || []).map(item => <li key={item.requestId}>{item.command} — {item.outcome} · {item.evidenceType} · independently verified: {item.independentlyVerified ? "Yes" : "No"}</li>)}</ul>
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold uppercase text-muted-foreground">Acceptance criteria</h4>
                        <ul className="list-disc pl-5 text-sm">{(finalizationBundle.acceptanceCriteria || []).map((item, index) => <li key={index}>{typeof item === "string" ? item : JSON.stringify(item)}</li>)}</ul>
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold uppercase text-muted-foreground">Rollback steps</h4>
                        <ul className="list-disc pl-5 text-sm">{(finalizationBundle.rollbackSteps || []).map((item, index) => <li key={index}>{typeof item === "string" ? item : JSON.stringify(item)}</li>)}</ul>
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold uppercase text-muted-foreground">Manual application checklist</h4>
                        <ol className="list-decimal space-y-1 pl-5 text-sm">{(finalizationBundle.manualApplicationChecklist || []).map((item, index) => <li key={index}>{item}</li>)}</ol>
                      </div>
                      <pre className="max-h-[32rem] overflow-auto rounded-lg bg-muted p-3 text-xs text-foreground">{finalizationBundle.patch}</pre>
                      <p className="text-xs text-amber-700">{finalizationBundle.evidenceLimitations}</p>
                      <p className="text-xs text-muted-foreground">No repository change, commit, push, merge or deployment has been performed by preparing this package.</p>
                    </div>
                  )}
                </div>
              )}

              {selectedRequest.requestType === "AETHER_TEST_EVIDENCE" && (
                <div className="space-y-2 rounded-xl border border-border p-3">
                  <h3 className="text-sm font-semibold text-foreground">Submitted test evidence</h3>
                  <p className="text-sm">Outcome: <strong>{selectedRequest.plan?.outcome}</strong></p>
                  <p className="text-xs text-muted-foreground">Command: {selectedRequest.plan?.command}</p>
                  <p className="text-xs text-muted-foreground">Patch SHA-256: {selectedRequest.plan?.patchHash}</p>
                  <p className="whitespace-pre-wrap text-sm text-foreground">{selectedRequest.plan?.evidenceSummary}</p>
                  <p className="text-xs text-amber-700">Evidence type: Admin self-reported · Independently verified: No</p>
                </div>
              )}

              {selectedRequest.requestType === "AETHER_CHANGE_SCOPE" && selectedRequest.status === "APPROVED" && (
                <div className="space-y-3 rounded-xl border border-border p-3">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Review Aether generated patch</h3>
                    <p className="mt-1 text-xs text-muted-foreground">Enter the successful execution history ID for this implementation task. The server checks every diff path against the approved scope and returns a review-only patch. No repository files are changed.</p>
                  </div>
                  <input
                    type="number"
                    min="1"
                    value={patchExecutionId}
                    onChange={(event) => setPatchExecutionId(event.target.value)}
                    placeholder="Successful execution history ID"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                  {actionError && <p role="alert" className="text-sm text-rose-600">{actionError}</p>}
                  <button
                    type="button"
                    onClick={handlePatchReview}
                    disabled={patchReviewLoading || !patchExecutionId.trim()}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {patchReviewLoading ? "Validating patch..." : "Validate and preview patch"}
                  </button>
                  {patchReviewResult && (
                    <div className="space-y-2">
                      <p role="status" className="text-sm font-semibold text-emerald-700">Patch review request created · {patchReviewResult.files?.length || 0} file(s)</p>
                      <p className="text-xs text-muted-foreground">Approval request: {patchReviewResult.patchApprovalRequestId} · {patchReviewResult.patchApprovalStatus}</p>
                      <p className="text-xs text-amber-700">Automated tests have not been run by this review step. Verify the required tests and acceptance criteria manually before approving or applying the patch.</p>
                      <pre className="max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs text-foreground">{patchReviewResult.patch}</pre>
                      <pre className="max-h-48 overflow-auto rounded-lg bg-muted p-3 text-xs text-foreground">{JSON.stringify(patchReviewResult.checks, null, 2)}</pre>
                      <p className="text-xs text-muted-foreground">{patchReviewResult.nextStep}</p>
                      <div className="space-y-3 rounded-lg border border-border p-3">
                        <h4 className="text-sm font-semibold text-foreground">Submit manual test evidence</h4>
                        <p className="text-xs text-muted-foreground">Run only the exact test command listed in the approved change scope. This form records Admin-reported evidence; it does not run or independently verify tests.</p>
                        <input value={testEvidenceCommand} onChange={(event) => setTestEvidenceCommand(event.target.value)} placeholder="Exact approved test command" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" />
                        <select value={testEvidenceOutcome} onChange={(event) => setTestEvidenceOutcome(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
                          <option value="PASS">PASS</option>
                          <option value="FAIL">FAIL</option>
                        </select>
                        <textarea value={testEvidenceSummary} onChange={(event) => setTestEvidenceSummary(event.target.value)} maxLength={4000} rows={3} placeholder="Test output summary, environment and any relevant failure details" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" />
                        <button type="button" onClick={handleTestEvidenceSubmit} disabled={testEvidenceSubmitting || !testEvidenceCommand.trim() || !testEvidenceSummary.trim()} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground disabled:opacity-50">
                          {testEvidenceSubmitting ? "Submitting evidence..." : "Submit test evidence for review"}
                        </button>
                        {testEvidenceResult && <p role="status" className="text-xs text-emerald-700">Evidence request {testEvidenceResult.requestId} created · {testEvidenceResult.outcome} · Admin-reported, not independently verified.</p>}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {selectedRequest.requestType === "AETHER_IMPLEMENTATION" && selectedRequest.status === "APPROVED" && (
                <div className="space-y-3 rounded-xl border border-border p-3">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Submit the discovered change scope</h3>
                    <p className="mt-1 text-xs text-muted-foreground">After the implementation task completes read-only scope discovery, paste its JSON manifest here. This creates a separate Admin approval; it does not execute changes.</p>
                  </div>
                  <textarea
                    value={scopeManifestText}
                    onChange={(event) => setScopeManifestText(event.target.value)}
                    rows={12}
                    maxLength={30000}
                    placeholder={`{
  "scopeReady": true,
  "affectedFiles": [{"path":"backend-new/src/...","reason":"Why this file changes","evidence":"Repository evidence"}],
  "affectedModules": ["Module name"],
  "currentBehavior": "Current behavior",
  "proposedBehavior": "Proposed behavior",
  "tests": ["Exact test file or command"],
  "resources": [{"assignmentId": 1, "operation": "EXACT_CONFIGURED_OPERATION", "access": "READ", "purpose": "Why required"}],
  "schemaImpact": "NONE or exact impact",
  "risks": ["Risk and mitigation"],
  "implementationSteps": ["Step 1"],
  "acceptanceCriteria": ["Measurable criterion"],
  "rollbackSteps": ["Rollback step"],
  "postChangeVerification": ["Verification step"]
}`}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
                  />
                  {scopeNotice && <p role="status" className="text-sm text-muted-foreground">{scopeNotice}</p>}
                  <button
                    type="button"
                    onClick={handleChangeScopeSubmit}
                    disabled={scopeSubmitting || !scopeManifestText.trim()}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {scopeSubmitting ? "Submitting..." : "Submit scope for separate approval"}
                  </button>
                </div>
              )}

              {selectedRequest.status === "PENDING_APPROVAL" && (
                <div className="space-y-3 rounded-xl border border-border p-3">
                  <label htmlFor="approvalReason" className="block text-sm font-medium text-foreground">
                    Decision reason
                  </label>
                  <textarea
                    id="approvalReason"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    rows={3}
                    maxLength={2000}
                    placeholder="Record why this request is approved or rejected..."
                    className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary/100 focus:ring-2 focus:ring-primary/15"
                  />
                  {actionError && (
                    <p role="alert" className="text-sm text-rose-600">{actionError}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecision("APPROVE")}
                      disabled={deciding}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-card hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {deciding ? "Saving..." : "Approve"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision("REJECT")}
                      disabled={deciding || !reason.trim()}
                      className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-card hover:bg-rose-700 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {selectedRequest.decision && (
                <div className="rounded-xl bg-muted p-3">
                  <p className="text-sm font-semibold text-foreground">
                    Decision: {selectedRequest.decision.outcome}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {selectedRequest.decision.reason || "No reason supplied."}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    By {selectedRequest.decision.approverId} · {formatDate(selectedRequest.decision.decidedAt)}
                  </p>
                </div>
              )}

              <div>
                <h3 className="mb-3 text-sm font-semibold text-foreground">Audit history</h3>
                {events.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No audit events recorded.</p>
                ) : (
                  <ol className="space-y-3 border-l border-border pl-4">
                    {events.map((event) => (
                      <li key={event.id} className="relative">
                        <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary/100" />
                        <p className="text-sm font-medium text-foreground">
                          {event.eventType.replaceAll("_", " ")}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {event.actorType} / {event.actorId} · {formatDate(event.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </AdminPageContainer>
  );
}
