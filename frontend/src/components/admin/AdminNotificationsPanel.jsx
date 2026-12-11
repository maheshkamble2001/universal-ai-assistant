import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../api/adminApi";
import { API_BASE_URL } from "../../config/api";

function isMuted(mutedUntil) {
  return Boolean(mutedUntil && new Date(mutedUntil).getTime() > Date.now());
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function AdminNotificationsPanel() {
  const [health, setHealth] = useState(null);
  const [notifications, setNotifications] = useState(null);
  const [notificationStatus, setNotificationStatus] = useState("all");
  const [notificationType, setNotificationType] = useState("all");
  const [notificationSearch, setNotificationSearch] = useState("");
  const [preferences, setPreferences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedExhaustedIds, setSelectedExhaustedIds] = useState([]);
  const [recoveryReason, setRecoveryReason] = useState("");
  const [recoverySearch, setRecoverySearch] = useState("");
  const [recoveryHistory, setRecoveryHistory] = useState([]);
  const [recoveryHistoryPagination, setRecoveryHistoryPagination] = useState({
    page: 1, totalPages: 1, totalRecords: 0, hasNextPage: false,
  });

  const loadPanel = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const results = await Promise.allSettled([
        apiRequest("/admin/notifications/delivery-health"),
        apiRequest("/admin/notifications?page=1&pageSize=5"),
        apiRequest("/admin/notifications/preferences"),
        apiRequest("/admin/notifications/recovery-history?page=1&limit=5"),
      ]);
      const [healthResult, notificationResult, preferenceResult, recoveryResult] = results;
      const failures = [];
      if (healthResult.status === "fulfilled") {
        setHealth(healthResult.value?.data || null);
      } else {
        failures.push("Delivery health could not be refreshed.");
      }
      if (notificationResult.status === "fulfilled") {
        setNotifications(notificationResult.value?.data || null);
      } else {
        failures.push("Recent notifications could not be refreshed.");
      }
      if (preferenceResult.status === "fulfilled") {
        setPreferences(Array.isArray(preferenceResult.value?.data) ? preferenceResult.value.data : []);
      } else {
        failures.push("Notification preferences could not be refreshed.");
      }
      if (recoveryResult.status === "fulfilled") {
        setRecoveryHistory(Array.isArray(recoveryResult.value?.data) ? recoveryResult.value.data : []);
        setRecoveryHistoryPagination(recoveryResult.value?.pagination || {
          page: 1, totalPages: 1, totalRecords: 0, hasNextPage: false,
        });
      } else {
        failures.push("Notification recovery history could not be refreshed.");
      }
      if (failures.length) {
        setError(failures.join(" "));
      }
    } catch (err) {
      setError(err.message || "Unable to load notification center.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPanel();
  }, [loadPanel]);

  async function applyNotificationFilters(event) {
    event.preventDefault();
    setBusy("notification-filter");
    setError("");
    try {
      const query = new URLSearchParams({
        page: "1",
        pageSize: "5",
        status: notificationStatus,
        type: notificationType,
      });
      if (notificationSearch.trim()) query.set("search", notificationSearch.trim());
      const result = await apiRequest(`/admin/notifications?${query.toString()}`);
      setNotifications(result?.data || null);
    } catch (err) {
      setError(err.message || "Unable to filter notifications.");
    } finally {
      setBusy("");
    }
  }

  async function loadMoreNotifications() {
    if (!notifications || notifications.page >= notifications.totalPages || busy) return;
    setBusy("notification-more");
    setError("");
    try {
      const query = new URLSearchParams({
        page: String(notifications.page + 1),
        pageSize: "5",
        status: notificationStatus,
        type: notificationType,
      });
      if (notificationSearch.trim()) query.set("search", notificationSearch.trim());
      const result = await apiRequest(`/admin/notifications?${query.toString()}`);
      const next = result?.data;
      if (next) {
        setNotifications((current) => ({
          ...next,
          items: [...(current?.items || []), ...(next.items || []).filter(
            (item) => !(current?.items || []).some((existing) => existing.id === item.id)
          )],
        }));
      }
    } catch (err) {
      setError(err.message || "Unable to load more notifications.");
    } finally {
      setBusy("");
    }
  }

  async function loadMoreRecoveryHistory() {
    if (!recoveryHistoryPagination.hasNextPage || busy) return;
    const nextPage = recoveryHistoryPagination.page + 1;
    setBusy("recovery-history");
    setError("");
    try {
      const result = await apiRequest(
        `/admin/notifications/recovery-history?page=${nextPage}&limit=5&search=${encodeURIComponent(recoverySearch.trim())}`
      );
      const nextItems = Array.isArray(result?.data) ? result.data : [];
      setRecoveryHistory((current) => {
        const knownIds = new Set(current.map((entry) => entry.id));
        return [...current, ...nextItems.filter((entry) => !knownIds.has(entry.id))];
      });
      setRecoveryHistoryPagination(result?.pagination || {
        page: nextPage, totalPages: nextPage, totalRecords: recoveryHistory.length + nextItems.length,
        hasNextPage: false,
      });
    } catch (err) {
      setError(err.message || "Unable to load more recovery history.");
    } finally {
      setBusy("");
    }
  }

  async function exportRecoveryHistory() {
    setBusy("recovery-export");
    setError("");
    try {
      const token = sessionStorage.getItem("accessToken");
      if (!token) throw new Error("Please log in to continue.");
      const query = new URLSearchParams();
      if (recoverySearch.trim()) query.set("search", recoverySearch.trim());
      const response = await fetch(
        `${API_BASE_URL}/admin/notifications/recovery-history/export?${query.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.ok) {
        let result = null;
        try { result = await response.json(); } catch { /* non-JSON error response */ }
        throw new Error(result?.message || `Export failed (${response.status}).`);
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "notification-recovery-history.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      setMessage("Recovery history CSV export downloaded.");
    } catch (err) {
      setError(err.message || "Unable to export recovery history.");
    } finally {
      setBusy("");
    }
  }

  async function applyRecoveryHistorySearch(event) {
    event.preventDefault();
    setBusy("recovery-history");
    setError("");
    try {
      const result = await apiRequest(
        `/admin/notifications/recovery-history?page=1&limit=5&search=${encodeURIComponent(recoverySearch.trim())}`
      );
      setRecoveryHistory(Array.isArray(result?.data) ? result.data : []);
      setRecoveryHistoryPagination(result?.pagination || {
        page: 1, totalPages: 1, totalRecords: 0, hasNextPage: false,
      });
    } catch (err) {
      setError(err.message || "Unable to search recovery history.");
    } finally {
      setBusy("");
    }
  }

  async function retryFailed() {
    setBusy("retry");
    setError("");
    setMessage("");
    try {
      const result = await apiRequest("/admin/notifications/retry-failed", { method: "POST" });
      const queued = Number(result?.data?.queued || 0);
      const exhaustedSkipped = Number(result?.data?.exhaustedSkipped || 0);
      setMessage(
        result?.message ||
        `${queued} failed notification(s) queued for retry. ${exhaustedSkipped} exhausted item(s) require manual recovery.`
      );
      await loadPanel();
    } catch (err) {
      setError(err.message || "Unable to queue failed notifications for retry.");
    } finally {
      setBusy("");
    }
  }

  async function recoverExhausted() {
    setBusy("recover-exhausted");
    setError("");
    setMessage("");
    try {
      const result = await apiRequest("/admin/notifications/retry-exhausted", {
        method: "POST",
        body: { ids: selectedExhaustedIds, reason: recoveryReason.trim() },
      });
      setMessage(result?.message || "Selected notifications queued for manual recovery.");
      setSelectedExhaustedIds([]);
      setRecoveryReason("");
      await loadPanel();
    } catch (err) {
      setError(err.message || "Unable to recover exhausted notifications.");
    } finally {
      setBusy("");
    }
  }

  async function updatePreference(preference, changes) {
    setBusy(preference.notificationType);
    setError("");
    setMessage("");
    try {
      const result = await apiRequest(
        `/admin/notifications/preferences/${encodeURIComponent(preference.notificationType)}`,
        { method: "PATCH", body: { enabled: changes.enabled, mutedUntil: changes.mutedUntil } }
      );
      if (!result?.success || !Array.isArray(result.data)) {
        throw new Error(result?.message || "The preference update was not confirmed.");
      }
      setPreferences(result.data);
      setMessage("Notification preference saved.");
    } catch (err) {
      setError(err.message || "Unable to save notification preference.");
    } finally {
      setBusy("");
    }
  }

  async function markRead(notificationId) {
    setBusy(`read-${notificationId}`);
    setError("");
    try {
      await apiRequest(`/admin/notifications/${notificationId}/read`, { method: "PATCH" });
      await loadPanel();
    } catch (err) {
      setError(err.message || "Unable to mark notification as read.");
    } finally {
      setBusy("");
    }
  }

  async function clearReadNotifications() {
    setBusy("clear-read");
    setError("");
    setMessage("");
    try {
      const result = await apiRequest("/admin/notifications/read", { method: "DELETE" });
      setMessage(result?.message || "Read notifications cleared.");
      const query = new URLSearchParams({
        page: "1", pageSize: "5", status: notificationStatus, type: notificationType,
      });
      if (notificationSearch.trim()) query.set("search", notificationSearch.trim());
      const refreshed = await apiRequest(`/admin/notifications?${query.toString()}`);
      setNotifications(refreshed?.data || null);
    } catch (err) {
      setError(err.message || "Unable to clear read notifications.");
    } finally {
      setBusy("");
    }
  }

  async function markAllRead() {
    setBusy("read-all");
    setError("");
    try {
      const result = await apiRequest("/admin/notifications/read-all", { method: "PATCH" });
      setMessage(result?.message || "Notifications marked as read.");
      await loadPanel();
    } catch (err) {
      setError(err.message || "Unable to mark notifications as read.");
    } finally {
      setBusy("");
    }
  }

  const counts = health?.counts || { pending: 0, delivered: 0, failed: 0, suppressed: 0 };
  const backlog = health?.backlog || {
    duePending: 0, retryableFailed: 0, exhausted: 0, oldestOutstandingAt: null,
    oldestOutstandingAgeMinutes: null,
  };
  const operationalStatus = health?.operationalStatus || "HEALTHY";
  const operationalAlerts = Array.isArray(health?.alerts) ? health.alerts : [];
  const activity = health?.activity || {
    last24Hours: { delivered: 0, failed: 0, suppressed: 0 },
    last7Days: { delivered: 0, failed: 0, suppressed: 0, averageAttemptsForDelivery: null },
    latestDeliveryAt: null,
    latestFailureAt: null,
  };
  const failedItems = Array.isArray(health?.failedItems) ? health.failedItems : [];
  const exhaustedItems = Array.isArray(health?.exhaustedItems) ? health.exhaustedItems : [];
  const items = Array.isArray(notifications?.items) ? notifications.items : [];

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="notification-center-title">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 id="notification-center-title" className="text-lg font-bold text-slate-950">Notification center</h2>
          <p className="mt-1 text-sm text-slate-600">Review delivery health, recent alerts and notification preferences.</p>
        </div>
        <button type="button" onClick={loadPanel} disabled={loading || Boolean(busy)} className="w-fit rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          {loading ? "Refreshing..." : "Refresh notifications"}
        </button>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {message && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}

      {loading && !health ? (
        <p role="status" className="text-sm text-slate-500">Loading notification center...</p>
      ) : (
        <>
          {health?.available === false ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4" role="status">
              <h3 className="text-sm font-semibold text-amber-900">Delivery tracking is not configured</h3>
              <p className="mt-2 text-sm text-amber-800">{health.message || "No delivery-status source is configured, so delivery metrics are unavailable."}</p>
              <p className="mt-2 text-xs text-amber-800">Current storage supports in-app notifications and audit history only. Retry controls are disabled until a real delivery queue is identified and connected.</p>
            </div>
          ) : (
            <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Pending", counts.pending],
              ["Delivered", counts.delivered],
              ["Failed", counts.failed],
              ["Suppressed", counts.suppressed],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value ?? 0}</p>
              </div>
            ))}
          </div>

          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl border p-4 ${
              operationalStatus === "CRITICAL"
                ? "border-red-300 bg-red-50"
                : operationalStatus === "WARNING"
                  ? "border-amber-300 bg-amber-50"
                  : "border-emerald-200 bg-emerald-50"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Notification operational status</h3>
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                operationalStatus === "CRITICAL"
                  ? "bg-red-100 text-red-800"
                  : operationalStatus === "WARNING"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
              }`}>{operationalStatus}</span>
            </div>
            {operationalAlerts.length ? (
              <ul className="mt-3 space-y-2">
                {operationalAlerts.map((alert) => (
                  <li key={alert.code} className="text-sm text-slate-800">
                    <span className="font-semibold">{alert.severity.toUpperCase()}:</span> {alert.message}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-700">No notification delivery thresholds are currently breached.</p>
            )}
            <p className="mt-2 text-xs text-slate-600">
              Thresholds: due backlog warning at 10 / critical at 50; oldest outstanding warning at 15 minutes / critical at 60 minutes; exhausted retries are critical.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 p-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Delivery activity</h3>
              <p className="mt-1 text-xs text-slate-500">Recent delivery outcomes and operational timestamps.</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                ["Delivered · 24 hours", activity.last24Hours.delivered],
                ["Failed · 24 hours", activity.last24Hours.failed],
                ["Suppressed · 24 hours", activity.last24Hours.suppressed],
                ["Delivered · 7 days", activity.last7Days.delivered],
                ["Failed · 7 days", activity.last7Days.failed],
                ["Suppressed · 7 days", activity.last7Days.suppressed],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{value ?? 0}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 text-xs text-slate-600 sm:flex-row sm:flex-wrap sm:gap-5">
              <p>Average attempts per delivery (7 days): <span className="font-semibold text-slate-900">{activity.last7Days.averageAttemptsForDelivery ?? "—"}</span></p>
              <p>Latest successful delivery: <span className="font-semibold text-slate-900">{formatDate(activity.latestDeliveryAt)}</span></p>
              <p>Latest outstanding failure: <span className="font-semibold text-slate-900">{formatDate(activity.latestFailureAt)}</span></p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Due pending</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{backlog.duePending}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Retryable failed</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{backlog.retryableFailed}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Attempts exhausted</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{backlog.exhausted}</p>
            </div>
            <p className="text-xs text-slate-500 sm:col-span-3">
              Oldest outstanding notification: {formatDate(backlog.oldestOutstandingAt)}
              {backlog.oldestOutstandingAgeMinutes !== null && (
                <span> · Age: {backlog.oldestOutstandingAgeMinutes} minute(s)</span>
              )}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Failed delivery queue</h3>
              <p className="mt-1 text-xs text-slate-500">{failedItems.length} recent failed item(s) shown. Automatic retry excludes exhausted items; those require reason-recorded manual recovery below.</p>
            </div>
            <button type="button" onClick={retryFailed} disabled={!backlog.retryableFailed || Boolean(busy)} className="w-fit rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50">
              {busy === "retry" ? "Queuing..." : "Retry failed deliveries"}
            </button>
          </div>
          {exhaustedItems.length > 0 && (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Manual recovery — attempts exhausted</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Select up to 10 items. Recovery resets their attempt count and is recorded in the audit log.
                </p>
              </div>
              <ul className="space-y-2">
                {exhaustedItems.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 rounded-lg border border-amber-100 bg-white p-3">
                    <input
                      type="checkbox"
                      checked={selectedExhaustedIds.includes(item.id)}
                      disabled={Boolean(busy) || (!selectedExhaustedIds.includes(item.id) && selectedExhaustedIds.length >= 10)}
                      onChange={(event) => setSelectedExhaustedIds((current) =>
                        event.target.checked
                          ? [...current, item.id]
                          : current.filter((id) => id !== item.id)
                      )}
                      aria-label={`Select exhausted notification ${item.id}`}
                      className="mt-1"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{item.notification_type} · {item.event_key}</p>
                      <p className="mt-1 text-xs text-slate-600">Attempts: {item.attempts} · Created: {formatDate(item.created_at)}</p>
                      <p className="mt-1 break-words text-xs text-red-700">{item.last_error || "No error details recorded."}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <label className="block text-xs font-medium text-slate-700" htmlFor="notification-recovery-reason">
                Recovery reason (required, 10–500 characters)
              </label>
              <textarea
                id="notification-recovery-reason"
                value={recoveryReason}
                onChange={(event) => setRecoveryReason(event.target.value)}
                maxLength={500}
                rows={2}
                disabled={Boolean(busy)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                placeholder="Explain why these exhausted deliveries should be retried."
              />
              <button
                type="button"
                onClick={recoverExhausted}
                disabled={Boolean(busy) || selectedExhaustedIds.length === 0 || recoveryReason.trim().length < 10}
                className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === "recover-exhausted" ? "Recovering..." : `Manually recover selected (${selectedExhaustedIds.length})`}
              </button>
            </div>
          )}

            </>
          )}

          <div className="border-t border-slate-200 pt-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Manual recovery history</h3>
                <p className="mt-1 text-xs text-slate-500">Search by administrator name, notification ID or recorded recovery details.</p>
              </div>
              <form onSubmit={applyRecoveryHistorySearch} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <input
                  type="search"
                  value={recoverySearch}
                  onChange={(event) => setRecoverySearch(event.target.value)}
                  maxLength={100}
                  aria-label="Search recovery history"
                  placeholder="Name, notification ID..."
                  className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-64"
                />
                <button type="submit" disabled={Boolean(busy)} className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {busy === "recovery-history" ? "Searching..." : "Search"}
                </button>
                <button type="button" onClick={exportRecoveryHistory} disabled={Boolean(busy)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">
                  {busy === "recovery-export" ? "Exporting..." : "Export CSV"}
                </button>
              </form>
            </div>
            {recoveryHistory.length ? (
              <ul className="mt-3 space-y-2">
                {recoveryHistory.map((entry) => (
                  <li key={entry.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{entry.actorName}</p>
                      <p className="text-xs text-slate-500">{formatDate(entry.createdAt)}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Recovered notification IDs: {entry.notificationIds.join(", ") || "Not recorded"}
                    </p>
                    <p className="mt-2 text-sm text-slate-700">{entry.reason || "No recovery reason recorded."}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No manual recovery actions recorded yet.</p>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Showing {recoveryHistory.length} of {recoveryHistoryPagination.totalRecords} recovery action(s)
              </p>
              {recoveryHistoryPagination.hasNextPage && (
                <button
                  type="button"
                  onClick={loadMoreRecoveryHistory}
                  disabled={Boolean(busy)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === "recovery-history" ? "Loading..." : "Load more history"}
                </button>
              )}
            </div>
          </div>

          {failedItems.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {failedItems.map((item) => (
                <li key={item.id} className="px-4 py-3">
                  <p className="text-sm font-medium text-slate-900">{item.notification_type} · {item.event_key}</p>
                  <p className="mt-1 text-xs text-slate-600">Attempts: {item.attempts} · Next retry: {formatDate(item.next_attempt_at)}</p>
                  <p className="mt-1 break-words text-xs text-red-700">{item.last_error || "No error details recorded."}</p>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-slate-200 pt-5">
            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Recent notifications</h3>
                <p className="mt-1 text-xs text-slate-500">{notifications?.unreadCount ?? 0} unread notification(s)</p>
              </div>
              <form onSubmit={applyNotificationFilters} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <input
                  type="search"
                  value={notificationSearch}
                  onChange={(event) => setNotificationSearch(event.target.value)}
                  maxLength={100}
                  aria-label="Search notifications"
                  placeholder="Search title or message"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                />
                <select value={notificationStatus} onChange={(event) => setNotificationStatus(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" aria-label="Notification status">
                  <option value="all">All statuses</option>
                  <option value="unread">Unread</option>
                  <option value="read">Read</option>
                </select>
                <select value={notificationType} onChange={(event) => setNotificationType(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" aria-label="Notification category">
                  <option value="all">All categories</option>
                  <option value="GROUNDING_REPORT_READY">Knowledge reports</option>
                </select>
                <button type="submit" disabled={Boolean(busy)} className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-4">
                  {busy === "notification-filter" ? "Filtering..." : "Apply filters"}
                </button>
              </form>
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-3">
              <button type="button" onClick={clearReadNotifications} disabled={Boolean(busy) || !(notifications?.total > 0)} className="text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-50">
                {busy === "clear-read" ? "Clearing..." : "Clear read notifications"}
              </button>
              <button type="button" onClick={markAllRead} disabled={!notifications?.unreadCount || Boolean(busy)} className="text-sm font-semibold text-indigo-700 hover:text-indigo-900 disabled:opacity-50">
                {busy === "read-all" ? "Saving..." : "Mark all read"}
              </button>
            </div>
            {items.length ? (
              <ul className="mt-3 divide-y divide-slate-100">
                {items.map((item) => (
                  <li key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        {!item.isRead && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">Unread</span>}
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                      <p className="mt-1 text-xs text-slate-400">{formatDate(item.createdAt)}</p>
                    </div>
                    {!item.isRead && (
                      <button type="button" onClick={() => markRead(item.id)} disabled={Boolean(busy)} className="w-fit text-xs font-semibold text-indigo-700 hover:text-indigo-900 disabled:opacity-50">
                        {busy === `read-${item.id}` ? "Saving..." : "Mark read"}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No notifications match these filters.</p>}
            {notifications && notifications.page < notifications.totalPages && (
              <div className="mt-3 text-center">
                <button type="button" onClick={loadMoreNotifications} disabled={Boolean(busy)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">
                  {busy === "notification-more" ? "Loading..." : "Load more notifications"}
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900">Notification preferences</h3>
            <div className="mt-3 space-y-3">
              {preferences.map((preference) => {
                const muted = isMuted(preference.mutedUntil);
                return (
                  <div key={preference.notificationType} className="flex flex-col gap-3 rounded-lg border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{preference.label}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {!preference.enabled ? "Disabled" : muted ? `Muted until ${formatDate(preference.mutedUntil)}` : "Enabled"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={Boolean(busy)} onClick={() => updatePreference(preference, {
                        enabled: !preference.enabled, mutedUntil: null,
                      })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                        {preference.enabled ? "Disable" : "Enable"}
                      </button>
                      <button type="button" disabled={Boolean(busy) || !preference.enabled} onClick={() => updatePreference(preference, {
                        enabled: true,
                        mutedUntil: muted ? null : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                      })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                        {muted ? "Unmute" : "Mute 24 hours"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
