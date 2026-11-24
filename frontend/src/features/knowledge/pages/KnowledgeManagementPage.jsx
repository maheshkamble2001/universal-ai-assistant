import { useCallback, useEffect, useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { apiRequest } from "../../../api/adminApi";
import { API_BASE_URL } from "../../../config/api.js";
import { extractDocxText } from "../../../utils/docxTextExtractor";
import { extractPdfText } from "../../../utils/pdfTextExtractor";
import { extractHtmlText } from "../../../utils/htmlTextExtractor";
import { extractMarkdownText } from "../../../utils/markdownTextExtractor";

const emptyForm = { title: "", sourceType: "MANUAL_TEXT", sourceUrl: "", sourceName: "", content: "" };
const statuses = ["ALL", "DRAFT", "PENDING_REVIEW", "APPROVED", "REJECTED", "PUBLISHED", "ARCHIVED"];

function Notice({ notice }) {
  if (!notice) return null;
  return <div role="status" className={`rounded-lg border p-3 text-sm ${notice.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{notice.message}</div>;
}
function Status({ value }) {
  const styles = { PUBLISHED: "bg-emerald-50 text-emerald-700", APPROVED: "bg-blue-50 text-blue-700", PENDING_REVIEW: "bg-amber-50 text-amber-700", REJECTED: "bg-red-50 text-red-700", ARCHIVED: "bg-slate-100 text-slate-600" };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[value] || "bg-slate-100 text-slate-600"}`}>{value?.replaceAll("_", " ")}</span>;
}

export default function KnowledgeManagementPage() {
  const [documents, setDocuments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [reviewNote, setReviewNote] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [retrievalCases, setRetrievalCases] = useState(JSON.stringify([{ query: "How do I protect knowledge data?", relevantDocumentIds: [1] }], null, 2));
  const [retrievalK, setRetrievalK] = useState("5");
  const [retrievalEvaluation, setRetrievalEvaluation] = useState(null);
  const [evaluatingRetrieval, setEvaluatingRetrieval] = useState(false);
  const [groundingQuery, setGroundingQuery] = useState("");
  const [groundingAnswer, setGroundingAnswer] = useState("");
  const [groundingResult, setGroundingResult] = useState(null);
  const [groundingDecisionNotes, setGroundingDecisionNotes] = useState({});
  const [groundingDecisionStatus, setGroundingDecisionStatus] = useState({});
  const [groundingRevisionChoices, setGroundingRevisionChoices] = useState({});
  const [savingGroundingDecision, setSavingGroundingDecision] = useState(false);
  const [evaluatingGrounding, setEvaluatingGrounding] = useState(false);
  const [groundingAuditHistory, setGroundingAuditHistory] = useState([]);
  const [groundingLatestDecisions, setGroundingLatestDecisions] = useState([]);
  const [groundingServerSummary, setGroundingServerSummary] = useState(null);
  const [groundingAuditPagination, setGroundingAuditPagination] = useState(null);
  const [loadingGroundingAudit, setLoadingGroundingAudit] = useState(false);
  const [exportingGroundingHistory, setExportingGroundingHistory] = useState(false);
  const [groundingReportSchedules, setGroundingReportSchedules] = useState([]);
  const [adminNotifications, setAdminNotifications] = useState([]);
  const [notificationDeliveryHealth, setNotificationDeliveryHealth] = useState({ counts: { pending: 0, delivered: 0, failed: 0 }, failedItems: [] });
  const [retryingNotifications, setRetryingNotifications] = useState(false);
  const [notificationPreferences, setNotificationPreferences] = useState([]);
  const [savingNotificationPreference, setSavingNotificationPreference] = useState(false);
  const [notificationFilter, setNotificationFilter] = useState("all");
  const [notificationPage, setNotificationPage] = useState(1);
  const [notificationPagination, setNotificationPagination] = useState({ total: 0, unreadCount: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [selectedGroundingReport, setSelectedGroundingReport] = useState(null);
  const [loadingSelectedReport, setLoadingSelectedReport] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [groundingReportRuns, setGroundingReportRuns] = useState({});
  const [loadingReportSchedules, setLoadingReportSchedules] = useState(false);
  const [reportScheduleForm, setReportScheduleForm] = useState({ name: "Weekly grounding review", frequency: "WEEKLY", runAtUtc: "09:00", dayOfWeek: "1", dayOfMonth: "1", notifyInApp: true });
  const [groundingExportPreview, setGroundingExportPreview] = useState(null);
  const [loadingGroundingPreview, setLoadingGroundingPreview] = useState(false);
  const [groundingExportFilters, setGroundingExportFilters] = useState({ startDate: "", endDate: "", evaluationAuditId: "", decisionType: "ALL" });
  const [groundingAuditTypeFilter, setGroundingAuditTypeFilter] = useState("ALL");
  const [groundingAuditSearch, setGroundingAuditSearch] = useState("");
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [importingUrl, setImportingUrl] = useState(false);
  const [importingFile, setImportingFile] = useState(false);
  const [fileImportProgress, setFileImportProgress] = useState(null);
  const [pdfOcrLanguages, setPdfOcrLanguages] = useState("eng");

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ page: "1", limit: "100" });
      if (filter !== "ALL") query.set("status", filter);
      if (search.trim()) query.set("search", search.trim());
      const result = await apiRequest(`/admin/knowledge/documents?${query}`);
      setDocuments(result.data || []);
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setLoading(false); }
  }, [filter, search]);

  const loadDocument = useCallback(async (id) => {
    if (!id) { setSelected(null); return; }
    try {
      const result = await apiRequest(`/admin/knowledge/documents/${id}`);
      setSelected(result.data);
      setForm({ title: result.data.title, sourceType: result.data.sourceType, sourceUrl: result.data.sourceUrl || "", sourceName: result.data.sourceName || "", content: result.data.content || "" });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
  }, []);

  useEffect(() => { loadDocuments(); }, [loadDocuments]);
  useEffect(() => {
    let isActive = true;
    const refreshNotifications = async () => {
      try {
        const params = new URLSearchParams({ status: notificationFilter, page: String(notificationPage), pageSize: "10" });
        const result = await apiRequest("/admin/notifications?" + params.toString());
        const healthResult = await apiRequest("/admin/notifications/delivery-health");
        const preferencesResult = await apiRequest("/admin/notifications/preferences");
        if (isActive) setNotificationPreferences(Array.isArray(preferencesResult.data) ? preferencesResult.data : []);
        if (isActive) setNotificationDeliveryHealth(healthResult.data || { counts: { pending: 0, delivered: 0, failed: 0 }, failedItems: [] });
        if (isActive) {
          const data = result.data || {};
          setAdminNotifications(Array.isArray(data.items) ? data.items : []);
          setNotificationPagination({ total: Number(data.total || 0), unreadCount: Number(data.unreadCount || 0),
            page: Number(data.page || notificationPage), pageSize: Number(data.pageSize || 10), totalPages: Number(data.totalPages || 1) });
        }
      } catch {
        // Background refresh is intentionally quiet; manual refresh reports errors.
      }
    };
    refreshNotifications();
    const intervalId = window.setInterval(refreshNotifications, 30000);
    return () => {
      isActive = false;
      window.clearInterval(intervalId);
    };
  }, [notificationFilter, notificationPage]);

  async function createDocument(event) {
    event.preventDefault(); setSaving(true); setNotice(null);
    try {
      const body = { ...form, sourceUrl: form.sourceType === "URL_REFERENCE" ? form.sourceUrl : null, sourceName: form.sourceName || null };
      const result = await apiRequest("/admin/knowledge/documents", { method: "POST", body });
      setCreating(false); setForm(emptyForm);
      await loadDocuments(); await loadDocument(result.data.id);
      setNotice({ type: "success", message: "Knowledge draft created. It is not searchable until reviewed and published." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setSaving(false); }
  }

  async function saveDraft(event) {
    event.preventDefault(); if (!selected) return;
    setSaving(true); setNotice(null);
    try {
      const body = { ...form, sourceUrl: form.sourceType === "URL_REFERENCE" ? form.sourceUrl : null, sourceName: form.sourceName || null };
      await apiRequest(`/admin/knowledge/documents/${selected.id}`, { method: "PATCH", body });
      await loadDocuments(); await loadDocument(selected.id);
      setNotice({ type: "success", message: "Draft saved as a new immutable version when content changed." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setSaving(false); }
  }

  async function action(path, body, successMessage) {
    if (!selected) return;
    setSaving(true); setNotice(null);
    try {
      await apiRequest(`/admin/knowledge/documents/${selected.id}/${path}`, { method: "POST", body });
      await loadDocuments(); await loadDocument(selected.id);
      setNotice({ type: "success", message: successMessage });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setSaving(false); }
  }

  async function runSearch(event) {
    event.preventDefault();
    try {
      const query = new URLSearchParams({ q: searchQuery, limit: "20" });
      const result = await apiRequest(`/admin/knowledge/search?${query}`);
      setSearchResults(result.data || []);
    } catch (error) { setNotice({ type: "error", message: error.message }); }
  }

  async function runRetrievalEvaluation(event) {
    event.preventDefault();
    setNotice(null);
    setRetrievalEvaluation(null);
    let cases;
    try {
      cases = JSON.parse(retrievalCases);
      if (!Array.isArray(cases)) throw new Error("The evaluation input must be a JSON array.");
    } catch (error) {
      setNotice({ type: "error", message: error.message || "Enter valid JSON evaluation cases." });
      return;
    }
    if (!window.confirm("Run retrieval evaluation? If semantic embeddings are enabled, the queries will be sent to the configured embedding provider. Continue?")) return;
    setEvaluatingRetrieval(true);
    try {
      const result = await apiRequest("/admin/knowledge/retrieval/evaluate", {
        method: "POST",
        body: { cases, k: Number(retrievalK), confirmExternalEmbedding: true },
      });
      setRetrievalEvaluation(result.data);
      setNotice({ type: "success", message: "Published knowledge retrieval evaluation completed." });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setEvaluatingRetrieval(false);
    }
  }

  async function runAnswerGroundingEvaluation(event) {
    event.preventDefault();
    setNotice(null);
    setGroundingResult(null);
    setEvaluatingGrounding(true);
    try {
      const result = await apiRequest("/admin/knowledge/answer-grounding/evaluate", {
        method: "POST",
        body: { query: groundingQuery, answer: groundingAnswer },
      });
      setGroundingResult(result.data);
      setGroundingDecisionNotes({});
      setGroundingDecisionStatus({});
      setGroundingRevisionChoices({});
      setNotice({ type: "success", message: "Grounding heuristic completed. Review flagged sentences manually." });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setEvaluatingGrounding(false);
    }
  }

  async function recordGroundingDecision(sentenceNumber, decision) {
    if (!groundingResult?.evaluationAuditId) {
      setNotice({ type: "error", message: "This evaluation has no audit reference. Run the evaluation again before recording a decision." });
      return;
    }
    setSavingGroundingDecision(true);
    setNotice(null);
    try {
      const result = await apiRequest("/admin/knowledge/answer-grounding/decisions", {
        method: "POST",
        body: {
          evaluationAuditId: groundingResult.evaluationAuditId,
          sentenceNumber,
          decision,
          note: groundingDecisionNotes[sentenceNumber] || "",
        },
      });
      setGroundingDecisionStatus((current) => ({ ...current, [sentenceNumber]: { decision, auditId: result.data?.decisionAuditId } }));
      setNotice({ type: "success", message: "Sentence " + sentenceNumber + ": " + decision.replaceAll("_", " ") + " decision recorded." });
      await loadGroundingAuditHistory(1);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setSavingGroundingDecision(false);
    }
  }

  async function reviseGroundingDecision(sentenceNumber, decision) {
    const current = groundingDecisionStatus[sentenceNumber];
    if (!groundingResult?.evaluationAuditId || !current?.auditId) {
      setNotice({ type: "error", message: "The current decision reference is unavailable. Refresh the evaluation before revising." });
      return;
    }
    setSavingGroundingDecision(true);
    setNotice(null);
    try {
      const result = await apiRequest("/admin/knowledge/answer-grounding/decisions/revise", {
        method: "POST",
        body: {
          evaluationAuditId: groundingResult.evaluationAuditId,
          sentenceNumber,
          previousDecisionAuditId: current.auditId,
          decision,
          note: groundingDecisionNotes[sentenceNumber] || "",
        },
      });
      setGroundingDecisionStatus((items) => ({ ...items, [sentenceNumber]: { decision, auditId: result.data?.revisionAuditId } }));
      setNotice({ type: "success", message: "Sentence " + sentenceNumber + " decision revised. Previous audit history is preserved." });
      await loadGroundingAuditHistory(1);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setSavingGroundingDecision(false);
    }
  }

  async function loadAdminNotifications(filter = notificationFilter, page = notificationPage) {
    setLoadingNotifications(true);
    try {
      const params = new URLSearchParams({ status: filter, page: String(page), pageSize: "10" });
      const result = await apiRequest("/admin/notifications?" + params.toString());
      const data = result.data || {};
      setAdminNotifications(Array.isArray(data.items) ? data.items : []);
      setNotificationPagination({ total: Number(data.total || 0), unreadCount: Number(data.unreadCount || 0),
        page: Number(data.page || page), pageSize: Number(data.pageSize || 10), totalPages: Number(data.totalPages || 1) });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setLoadingNotifications(false); }
  }

  function changeNotificationFilter(filter) {
    setNotificationFilter(filter);
    setNotificationPage(1);
    loadAdminNotifications(filter, 1);
  }

  function changeNotificationPage(page) {
    const nextPage = Math.max(1, Math.min(notificationPagination.totalPages, page));
    setNotificationPage(nextPage);
    loadAdminNotifications(notificationFilter, nextPage);
  }

  async function openGroundingReport(scheduleId, reportRunId) {
    setLoadingSelectedReport(true);
    setSelectedGroundingReport(null);
    try {
      const result = await apiRequest("/admin/knowledge/answer-grounding/reports/schedules/" + scheduleId + "/runs/" + reportRunId);
      if (!result.data) throw new Error("Report details were not returned.");
      const matchingNotification = adminNotifications.find((item) =>
        item.metadata?.scheduleId === scheduleId && item.metadata?.reportRunId === reportRunId && !item.isRead);
      if (matchingNotification) {
        await apiRequest("/admin/notifications/" + matchingNotification.id + "/read", { method: "PATCH" });
      }
      setSelectedGroundingReport(result.data);
      if (matchingNotification) await loadAdminNotifications();
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setLoadingSelectedReport(false); }
  }

  async function saveNotificationPreference(notificationType, enabled, mutedUntil = null) {
    setSavingNotificationPreference(true);
    try {
      const result = await apiRequest("/admin/notifications/preferences/" + encodeURIComponent(notificationType), {
        method: "PATCH",
        body: { enabled, mutedUntil },
      });
      setNotificationPreferences(Array.isArray(result.data) ? result.data : []);
      setNotice({ type: "success", message: "Notification preference saved." });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setSavingNotificationPreference(false);
    }
  }

  async function retryFailedNotificationDeliveries() {
    setRetryingNotifications(true);
    try {
      const result = await apiRequest("/admin/notifications/retry-failed", { method: "POST" });
      setNotice({ type: "success", message: (result.data?.queued || 0) + " failed notification(s) queued for retry." });
      const health = await apiRequest("/admin/notifications/delivery-health");
      setNotificationDeliveryHealth(health.data || { counts: { pending: 0, delivered: 0, failed: 0 }, failedItems: [] });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setRetryingNotifications(false); }
  }

  async function markAllAdminNotificationsRead() {
    try {
      await apiRequest("/admin/notifications/read-all", { method: "PATCH" });
      await loadAdminNotifications();
      setNotice({ type: "success", message: "All unread notifications marked as read." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
  }

  async function clearReadAdminNotifications() {
    if (!window.confirm("Permanently delete all read notifications? This cannot be undone.")) return;
    try {
      const result = await apiRequest("/admin/notifications/read", { method: "DELETE" });
      setNotificationPage(1);
      await loadAdminNotifications(notificationFilter, 1);
      setNotice({ type: "success", message: (result.data?.deleted || 0) + " read notification(s) cleared." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
  }

  async function markAdminNotificationRead(notificationId) {
    try {
      await apiRequest("/admin/notifications/" + notificationId + "/read", { method: "PATCH" });
      await loadAdminNotifications();
    } catch (error) { setNotice({ type: "error", message: error.message }); }
  }

  async function toggleReportNotifications(schedule) {
    try {
      await apiRequest("/admin/knowledge/answer-grounding/reports/schedules/" + schedule.id + "/notifications", { method: "PATCH", body: { enabled: !schedule.notifyInApp } });
      await loadGroundingReportSchedules();
      setNotice({ type: "success", message: "Notification preference updated." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
  }

  async function loadGroundingReportSchedules() {
    setLoadingReportSchedules(true);
    try {
      const result = await apiRequest("/admin/knowledge/answer-grounding/reports/schedules");
      setGroundingReportSchedules(Array.isArray(result.data) ? result.data : []);
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setLoadingReportSchedules(false); }
  }

  async function createGroundingReportSchedule(event) {
    event.preventDefault();
    setLoadingReportSchedules(true);
    try {
      const body = { name: reportScheduleForm.name, frequency: reportScheduleForm.frequency, runAtUtc: reportScheduleForm.runAtUtc, notifyInApp: reportScheduleForm.notifyInApp !== false };
      if (body.frequency === "WEEKLY") body.dayOfWeek = Number(reportScheduleForm.dayOfWeek);
      if (body.frequency === "MONTHLY") body.dayOfMonth = Number(reportScheduleForm.dayOfMonth);
      await apiRequest("/admin/knowledge/answer-grounding/reports/schedules", { method: "POST", body });
      await loadGroundingReportSchedules();
      setNotice({ type: "success", message: "Scheduled grounding report created. Times use UTC." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setLoadingReportSchedules(false); }
  }

  async function toggleGroundingReportSchedule(schedule) {
    try {
      await apiRequest("/admin/knowledge/answer-grounding/reports/schedules/" + schedule.id + "/status", { method: "PATCH", body: { enabled: !schedule.isEnabled } });
      await loadGroundingReportSchedules();
    } catch (error) { setNotice({ type: "error", message: error.message }); }
  }

  async function exportGroundingReport(scheduleId, runId, format) {
    if (!["csv", "json"].includes(format)) return;
    try {
      const token = sessionStorage.getItem("accessToken");
      if (!token) throw new Error("Please log in to continue.");
      const endpoint = API_BASE_URL + "/admin/knowledge/answer-grounding/reports/schedules/" + scheduleId + "/runs/" + runId + "/export?format=" + format;
      const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) {
        const contentType = response.headers.get("content-type") || "";
        const errorBody = contentType.includes("application/json") ? await response.json() : null;
        throw new Error(errorBody?.message || `Report export failed (${response.status}).`);
      }
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") || "";
      const filenameMatch = disposition.match(/filename="([^"]+)"/i);
      const filename = filenameMatch?.[1] || ("grounding-report-" + scheduleId + "-" + runId + "." + format);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      setNotice({ type: "success", message: "Scheduled report " + format.toUpperCase() + " downloaded." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
  }

  async function loadGroundingReportRuns(scheduleId) {
    try {
      const result = await apiRequest("/admin/knowledge/answer-grounding/reports/schedules/" + scheduleId + "/runs");
      setGroundingReportRuns((current) => ({ ...current, [scheduleId]: Array.isArray(result.data) ? result.data : [] }));
    } catch (error) { setNotice({ type: "error", message: error.message }); }
  }

  async function loadGroundingAuditHistory(page = 1) {
    setLoadingGroundingAudit(true);
    setNotice(null);
    try {
      const query = new URLSearchParams({ page: String(page), limit: "20" });
      const result = await apiRequest(`/admin/knowledge/answer-grounding/history?${query}`);
      const entries = Array.isArray(result.data?.events) ? result.data.events : [];
      setGroundingAuditHistory(entries);
      setGroundingLatestDecisions(Array.isArray(result.data?.latestDecisions) ? result.data.latestDecisions : []);
      setGroundingServerSummary(result.data?.summary || null);
      setGroundingAuditPagination(result.pagination || null);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setLoadingGroundingAudit(false);
    }
  }

  async function loadGroundingExportPreview() {
    setLoadingGroundingPreview(true);
    setGroundingExportPreview(null);
    setNotice(null);
    try {
      const token = sessionStorage.getItem("accessToken");
      if (!token) throw new Error("Please log in to continue.");
      const params = new URLSearchParams();
      if (groundingExportFilters.startDate) params.set("startDate", groundingExportFilters.startDate);
      if (groundingExportFilters.endDate) params.set("endDate", groundingExportFilters.endDate);
      if (groundingExportFilters.evaluationAuditId) params.set("evaluationAuditId", groundingExportFilters.evaluationAuditId);
      if (groundingExportFilters.decisionType !== "ALL") params.set("decisionType", groundingExportFilters.decisionType);
      const endpoint = API_BASE_URL + "/admin/knowledge/answer-grounding/history/export/preview?" + params.toString();
      const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.message || `Preview failed (${response.status}).`);
      setGroundingExportPreview(result.data || null);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setLoadingGroundingPreview(false);
    }
  }

  async function exportGroundingHistory(format) {
    if (!["json", "csv"].includes(format)) return;
    setExportingGroundingHistory(true);
    setNotice(null);
    try {
      const token = sessionStorage.getItem("accessToken");
      if (!token) throw new Error("Please log in to continue.");
      const params = new URLSearchParams({ format });
      if (groundingExportFilters.startDate) params.set("startDate", groundingExportFilters.startDate);
      if (groundingExportFilters.endDate) params.set("endDate", groundingExportFilters.endDate);
      if (groundingExportFilters.evaluationAuditId) params.set("evaluationAuditId", groundingExportFilters.evaluationAuditId);
      if (groundingExportFilters.decisionType !== "ALL") params.set("decisionType", groundingExportFilters.decisionType);
      const endpoint = API_BASE_URL + "/admin/knowledge/answer-grounding/history/export?" + params.toString();
      const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) {
        const contentType = response.headers.get("content-type") || "";
        const errorBody = contentType.includes("application/json") ? await response.json() : null;
        throw new Error(errorBody?.message || `Export failed (${response.status}).`);
      }
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") || "";
      const filenameMatch = disposition.match(/filename="([^"]+)"/i);
      const filename = filenameMatch?.[1] || ("grounding-review." + format);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      setNotice({ type: "success", message: "Grounding review " + format.toUpperCase() + " export downloaded." });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setExportingGroundingHistory(false);
    }
  }
  async function importUrlSource() {
    const url = form.sourceUrl.trim();
    if (!url) {
      setNotice({ type: "error", message: "Enter a website URL before importing." });
      return;
    }
    setImportingUrl(true);
    setNotice(null);
    try {
      const result = await apiRequest("/admin/knowledge/import-url", {
        method: "POST",
        body: { url },
      });
      setForm((current) => ({
        ...current,
        title: current.title.trim() ? current.title : result.data.title || result.data.sourceName,
        sourceType: "URL_REFERENCE",
        sourceUrl: result.data.sourceUrl,
        sourceName: result.data.sourceName,
        content: result.data.content,
      }));
      setNotice({
        type: "success",
        message: "Website content extracted. Review the title and text, then save it as a draft. Nothing has been published.",
      });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setImportingUrl(false);
    }
  }

  async function importTextFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setNotice(null);
    setImportingFile(true);
    setFileImportProgress(null);
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["txt", "docx", "pdf", "html", "htm", "md", "markdown"].includes(extension)) {
      setNotice({ type: "error", message: "Supported formats are UTF-8 .txt, .docx, text-based .pdf, .html/.htm and .md/.markdown files." });
      event.target.value = "";
      setImportingFile(false);
      return;
    }
    const maxSize = extension === "txt" ? 45 * 1024 : extension === "docx" || extension === "html" || extension === "htm" || extension === "md" || extension === "markdown" ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size < 1 || file.size > maxSize) {
      setNotice({ type: "error", message: extension === "txt" ? "Text file must be between 1 byte and 45 KB." : extension === "docx" ? "DOCX file must be between 1 byte and 5 MB." : extension === "html" || extension === "htm" ? "HTML file must be between 1 byte and 5 MB." : extension === "md" || extension === "markdown" ? "Markdown file must be between 1 byte and 5 MB." : "PDF file must be between 1 byte and 10 MB." });
      event.target.value = "";
      setImportingFile(false);
      return;
    }
    try {
      const content = extension === "docx"
        ? await extractDocxText(file)
        : extension === "pdf"
          ? await extractPdfText(file, { onProgress: setFileImportProgress, ocrLanguages: pdfOcrLanguages })
          : extension === "html" || extension === "htm"
            ? await extractHtmlText(file)
            : extension === "md" || extension === "markdown"
              ? await extractMarkdownText(file)
              : new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (!content.trim() || content.includes("\u0000")) throw new Error("File is empty or contains binary data.");
      if (new TextEncoder().encode(content).byteLength > 45 * 1024) {
        throw new Error("Extracted text exceeds the current 45 KB API payload limit. Split the document into smaller parts.");
      }
      setForm((current) => ({
        ...current,
        title: current.title.trim() ? current.title : file.name.replace(/\.(txt|docx|pdf|html|htm|md|markdown)$/i, "").slice(0, 160),
        sourceType: "MANUAL_TEXT",
        sourceUrl: "",
        sourceName: file.name,
        content,
      }));
      setNotice({ type: "success", message: `${extension.toUpperCase()} text extracted. Review the content, then save it as a draft.` });
    } catch (error) {
      setNotice({ type: "error", message: error.message || "Unable to decode this file as UTF-8 text." });
    }
    event.target.value = "";
    setImportingFile(false);
    setFileImportProgress(null);
  }

  const canEdit = selected && ["DRAFT", "REJECTED"].includes(selected.status);
  const filteredGroundingAuditHistory = groundingAuditHistory.filter((item) => {
    const matchesType = groundingAuditTypeFilter === "ALL" ||
      (groundingAuditTypeFilter === "EVALUATIONS" && item.action === "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED") ||
      (groundingAuditTypeFilter === "DECISIONS" && item.action !== "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED");
    const searchText = [
      item.id,
      item.actor_user_id,
      item.outcome,
      item.action,
      item.metadata?.decision,
      item.metadata?.sentenceNumber,
      item.metadata?.note,
    ].filter(Boolean).join(" ").toLowerCase();
    return matchesType && searchText.includes(groundingAuditSearch.trim().toLowerCase());
  });
  const groundingAuditSummary = groundingServerSummary || { evaluations: 0, decisionSentences: 0, approved: 0, flagged: 0, corrections: 0 };
  const unreadNotificationCount = notificationPagination.unreadCount;


  return (
    <AdminPageContainer>
      <PageHeader title="Knowledge Management" description="Ingest, version, review and publish trusted knowledge sources under Master Admin control." actions={<button type="button" onClick={() => { setCreating((value) => !value); setSelected(null); setForm(emptyForm); }} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">{creating ? "Close form" : "Add knowledge"}</button>} />
      <Notice notice={notice} />
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>Controlled ingestion:</strong> Website imports are fetched with public-network, redirect, timeout and size restrictions. Imported text remains a draft until Master Admin review, approval and explicit publication. No automatic AI activation is performed.
      </div>

      {creating && <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Create knowledge draft</h2>
        <form onSubmit={createDocument} className="mt-4 space-y-3">
          <input required minLength={2} maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Document title" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <label className="block rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-700">
            <span className="font-semibold">Import .txt (45 KB), .docx (5 MB), .pdf (10 MB), .html/.htm (5 MB) or .md/.markdown (5 MB)</span>
            <input type="file" disabled={importingFile || saving} accept=".txt,.docx,.pdf,.html,.htm,.md,.markdown,text/plain,application/pdf,text/html,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={importTextFile} className="mt-2 block w-full text-xs disabled:opacity-50" />
            <span className="mt-3 block text-xs font-medium text-slate-700">Scanned PDF OCR language</span>
            <select value={pdfOcrLanguages} onChange={(event) => setPdfOcrLanguages(event.target.value)} disabled={importingFile || saving} className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50">
              <option value="eng">English</option>
              <option value="hin">Hindi</option>
              <option value="mar">Marathi</option>
              <option value="eng+hin">English + Hindi</option>
              <option value="eng+mar">English + Marathi</option>
              <option value="hin+mar">Hindi + Marathi</option>
              <option value="eng+hin+mar">English + Hindi + Marathi</option>
            </select>
            {importingFile && <div className="mt-3 rounded-lg bg-indigo-50 p-3 text-xs text-indigo-800" role="status" aria-live="polite"><p className="font-semibold">{fileImportProgress?.stage === "ocr" ? `OCR page ${fileImportProgress.pageNumber || ""} of ${fileImportProgress.totalPages || ""}` : "Reading document..."}</p><p className="mt-1">{fileImportProgress?.status ? `OCR: ${fileImportProgress.status}` : "Keep this page open while extraction runs."}</p>{Number.isFinite(fileImportProgress?.progress) && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-indigo-100"><div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.max(0, Math.min(100, fileImportProgress.progress * 100))}%` }} /></div>}</div>}
            <span className="mt-1 block text-xs text-slate-500">Text and scanned PDF pages are processed in your browser (PDFs: up to 100 pages; the selected OCR language is used for pages without selectable text). OCR downloads its engine and language data when needed. The original PDF is not uploaded; review the extracted text before saving a draft.</span>
          </label>
          {form.sourceName && <p className="text-xs text-slate-500">Imported from: {form.sourceName}</p>}
          <select value={form.sourceType} onChange={(event) => setForm({ ...form, sourceType: event.target.value, sourceUrl: "" })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="MANUAL_TEXT">Manual text</option><option value="URL_REFERENCE">URL reference + supplied excerpt</option></select>
          {form.sourceType === "URL_REFERENCE" && <>
            <input type="url" required value={form.sourceUrl} onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })} placeholder="https://source.example/documentation" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <button type="button" disabled={importingUrl || saving} onClick={importUrlSource} className="rounded-lg border border-indigo-300 px-4 py-2 text-sm font-semibold text-indigo-700 disabled:opacity-50">{importingUrl ? "Fetching website..." : "Fetch website content"}</button>
            <p className="text-xs text-slate-500">Only public HTTP/HTTPS websites on standard ports. HTML/XHTML/plain text, up to 2 MB and 50,000 extracted characters. Review fetched text before saving.</p>
          </>}
          <textarea required minLength={1} maxLength={50000} rows={9} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} placeholder="Paste trusted source text or the excerpt you reviewed (maximum 50,000 characters)." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save draft"}</button>
        </form>
      </section>}

      <section className="grid gap-4 xl:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.7fr)]">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-900">Knowledge library</h2>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search titles..." className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select value={filter} onChange={(event) => setFilter(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{statuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select>
          {loading ? <p className="mt-4 text-sm text-slate-500">Loading knowledge documents...</p> : documents.length === 0 ? <p className="mt-4 text-sm text-slate-500">No matching documents. Add a draft to begin.</p> : <div className="mt-3 space-y-2">{documents.map((doc) => <button key={doc.id} type="button" onClick={() => { setCreating(false); loadDocument(doc.id); }} className={`w-full rounded-lg border p-3 text-left ${selected?.id === doc.id ? "border-indigo-300 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"}`}><span className="block text-sm font-semibold text-slate-900">{doc.title}</span><span className="mt-2 flex flex-wrap items-center gap-2"><Status value={doc.status} /><span className="text-xs text-slate-500">v{doc.currentVersion} · {doc.versionCount} versions</span></span></button>)}</div>}
        </div>

        <div className="space-y-4">
          {!selected ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Select a knowledge document to review its versions and lifecycle.</div> : <>
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{selected.title}</h2><p className="mt-1 text-xs text-slate-500">Document #{selected.id} · {selected.sourceType} · Version {selected.currentVersion}</p></div><Status value={selected.status} /></div>
              {selected.sourceUrl && <p className="mt-3 break-all text-xs text-indigo-700">Source reference: {selected.sourceUrl}</p>}{selected.sourceName && <p className="mt-2 text-xs text-slate-500">Imported file: {selected.sourceName}</p>}
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500">{selected.versions.map((version) => <span key={version.id} className="rounded bg-slate-100 px-2 py-1">v{version.versionNumber} · {version.contentHash.slice(0, 12)}</span>)}</div>
              {canEdit ? <form onSubmit={saveDraft} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                <input required minLength={2} maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <select value={form.sourceType} onChange={(event) => setForm({ ...form, sourceType: event.target.value, sourceUrl: "" })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="MANUAL_TEXT">Manual text</option><option value="URL_REFERENCE">URL reference</option></select>
                {form.sourceType === "URL_REFERENCE" && <input type="url" required value={form.sourceUrl} onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })} placeholder="Source URL" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />}
                <textarea required maxLength={50000} rows={9} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button disabled={saving} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Save draft version</button>
              </form> : <div className="mt-4 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-700">{selected.content}</div>}
              {selected.status === "DRAFT" || selected.status === "REJECTED" ? <button type="button" disabled={saving} onClick={() => action("submit", {}, "Document submitted for Master Admin review.")} className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Submit for review</button> : null}
              {selected.status === "PENDING_REVIEW" && <div className="mt-4 space-y-2 border-t border-slate-100 pt-4"><textarea rows={2} maxLength={1000} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder="Review note (optional)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /><div className="flex flex-wrap gap-2"><button type="button" disabled={saving} onClick={() => action("review", { decision: "APPROVE", note: reviewNote }, "Knowledge approved. It is not published yet.")} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve</button><button type="button" disabled={saving} onClick={() => action("review", { decision: "REJECT", note: reviewNote }, "Knowledge rejected. It can be revised and resubmitted.")} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Reject</button></div></div>}
              {selected.status === "APPROVED" && <button type="button" disabled={saving} onClick={() => { if (window.confirm("Publish this approved version to the knowledge search index?")) action("publish", {}, "Approved knowledge is now published and searchable."); }} className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Publish approved version</button>}
              {selected.status === "PUBLISHED" && <button type="button" disabled={saving} onClick={() => { if (window.confirm("Archive this document and remove it from published knowledge search?")) action("archive", {}, "Document archived and excluded from knowledge search."); }} className="mt-4 rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Archive published knowledge</button>}
            </section>
          </>}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Published knowledge search</h2>
        <p className="mt-1 text-xs text-slate-500">Keyword search across published chunks only. Drafts, pending reviews, rejected and archived content are excluded.</p>
        <form onSubmit={runSearch} className="mt-3 flex flex-col gap-2 sm:flex-row"><input required value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search published knowledge" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" /><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Search</button></form>
        {searchResults.length > 0 && <div className="mt-4 space-y-2">{searchResults.map((item) => <article key={`${item.documentId}-${item.chunkIndex}`} className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold text-indigo-700">{item.title} · v{item.versionNumber} · chunk {item.chunkIndex + 1}</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{item.content}</p></article>)}</div>}
        {searchResults.length === 0 && searchQuery && <p className="mt-3 text-sm text-slate-500">No published matches found.</p>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Answer grounding review</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">Checks sentence-level lexical overlap against matching Published Knowledge. This is a heuristic, not proof of factual correctness; paraphrases can be flagged and incorrect claims can still overlap.</p>
        <form onSubmit={runAnswerGroundingEvaluation} className="mt-3 space-y-3">
          <label className="block text-xs font-semibold text-slate-700" htmlFor="grounding-query">Knowledge query</label>
          <input id="grounding-query" required maxLength={500} value={groundingQuery} onChange={(event) => setGroundingQuery(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="e.g. SQLite database backup" />
          <label className="block text-xs font-semibold text-slate-700" htmlFor="grounding-answer">Answer to review</label>
          <textarea id="grounding-answer" required maxLength={8000} rows={5} value={groundingAnswer} onChange={(event) => setGroundingAnswer(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Paste an AI answer to compare with retrieved knowledge." />
          <button type="submit" disabled={evaluatingGrounding} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{evaluatingGrounding ? "Checking..." : "Evaluate answer grounding"}</button>
        </form>
        {groundingResult && <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Potential coverage</p><p className="mt-1 text-lg font-semibold text-slate-900">{(groundingResult.groundingCoverage * 100).toFixed(1)}%</p></div>
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Needs review</p><p className="mt-1 text-lg font-semibold text-slate-900">{groundingResult.needsReviewCount}</p></div>
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Evidence chunks</p><p className="mt-1 text-lg font-semibold text-slate-900">{groundingResult.evidenceChunkCount}</p></div>
          </div>
          <p className="text-xs text-amber-800">{groundingResult.disclaimer}</p>
          <div className="rounded-lg border border-slate-200 p-3">
            <h3 className="text-xs font-semibold text-slate-800">Retrieved evidence sources</h3>
            {groundingResult.evidenceSources?.length ? (
              <ul className="mt-2 space-y-2">
                {groundingResult.evidenceSources.map((source, index) => (
                  <li key={`${source.documentId}-${source.versionNumber}-${source.chunkIndex}-${index}`} className="text-xs text-slate-700">
                    <span className="font-semibold">{source.title}</span>
                    <span className="text-slate-500"> · Document #{source.documentId} · Version {source.versionNumber ?? "—"} · Chunk {source.chunkIndex + 1}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-xs text-slate-500">No matching published evidence was retrieved for this query.</p>}
          </div>
          {groundingResult.results.map((item) => <article key={item.sentenceNumber} className="rounded-lg border border-slate-200 p-3">
            <p className="text-xs font-semibold text-slate-700">Sentence {item.sentenceNumber} · {item.assessment.replaceAll("_", " ")}</p>
            <p className="mt-1 text-sm text-slate-800">{item.sentence}</p>
            <p className="mt-1 text-xs text-slate-500">Best single-chunk overlap: {(item.overlapRatio * 100).toFixed(1)}% · Matched tokens: {item.matchedTokenCount}/{item.tokenCount}</p>
            {item.evidenceMatches?.length > 0 && (
              <ul className="mt-2 space-y-1 border-l-2 border-slate-200 pl-3">
                {item.evidenceMatches.map((match, matchIndex) => (
                  <li key={`${match.documentId ?? "unknown"}-${match.versionNumber ?? "unknown"}-${match.chunkIndex ?? "unknown"}-${matchIndex}`} className="text-xs text-slate-600">
                    {match.title} · Document #{match.documentId ?? "—"} · Version {match.versionNumber ?? "—"} · Chunk {match.chunkIndex === null ? "—" : match.chunkIndex + 1} · {(match.overlapRatio * 100).toFixed(1)}% match
                  </li>
                ))}
              </ul>
            )}
            <label className="mt-3 block text-xs font-medium text-slate-700">
              Admin review note (optional)
              <input maxLength={500} value={groundingDecisionNotes[item.sentenceNumber] || ""} onChange={(event) => setGroundingDecisionNotes((current) => ({ ...current, [item.sentenceNumber]: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" placeholder="Add a short reason or correction note" />
            </label>
            {groundingDecisionStatus[item.sentenceNumber] ? (
              <div className="mt-3 rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-700">Current decision: {groundingDecisionStatus[item.sentenceNumber].decision.replaceAll("_", " ")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <select value={groundingRevisionChoices[item.sentenceNumber] || "FLAGGED"} onChange={(event) => setGroundingRevisionChoices((current) => ({ ...current, [item.sentenceNumber]: event.target.value }))} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs">
                    <option value="APPROVED">APPROVED</option>
                    <option value="FLAGGED">FLAGGED</option>
                    <option value="CORRECTION_REQUESTED">CORRECTION_REQUESTED</option>
                  </select>
                  <button type="button" disabled={savingGroundingDecision || groundingRevisionChoices[item.sentenceNumber] === groundingDecisionStatus[item.sentenceNumber].decision} onClick={() => reviseGroundingDecision(item.sentenceNumber, groundingRevisionChoices[item.sentenceNumber] || "FLAGGED")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-50">Revise decision</button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" disabled={savingGroundingDecision || !groundingResult.evaluationAuditId} onClick={() => recordGroundingDecision(item.sentenceNumber, "APPROVED")} className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800 disabled:opacity-50">Approve sentence</button>
                <button type="button" disabled={savingGroundingDecision || !groundingResult.evaluationAuditId} onClick={() => recordGroundingDecision(item.sentenceNumber, "FLAGGED")} className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-800 disabled:opacity-50">Flag for review</button>
                <button type="button" disabled={savingGroundingDecision || !groundingResult.evaluationAuditId} onClick={() => recordGroundingDecision(item.sentenceNumber, "CORRECTION_REQUESTED")} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800 disabled:opacity-50">Request correction</button>
              </div>
            )}
          </article>)}
        </div>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Answer grounding audit history</h2>
            <p className="mt-1 text-xs text-slate-500">Review recent grounding evaluation events. Original questions and answers are not stored in this history.</p>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-slate-600">From date
              <input type="date" value={groundingExportFilters.startDate} max={groundingExportFilters.endDate || undefined} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, startDate: event.target.value })); }} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"/>
            </label>
            <label className="text-xs font-medium text-slate-600">To date
              <input type="date" value={groundingExportFilters.endDate} min={groundingExportFilters.startDate || undefined} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, endDate: event.target.value })); }} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"/>
            </label>
            <label className="text-xs font-medium text-slate-600">Evaluation audit ID
              <input type="number" min="1" step="1" value={groundingExportFilters.evaluationAuditId} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, evaluationAuditId: event.target.value })); }} placeholder="All evaluations" className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"/>
            </label>
            <label className="text-xs font-medium text-slate-600">Decision type
              <select value={groundingExportFilters.decisionType} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, decisionType: event.target.value })); }} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm">
                <option value="ALL">All decisions</option>
                <option value="APPROVED">Approved</option>
                <option value="FLAGGED">Flagged</option>
                <option value="CORRECTION_REQUESTED">Correction requested</option>
              </select>
            </label>
            <p className="text-xs text-slate-500 sm:col-span-2 lg:col-span-4">These filters apply to both CSV and JSON exports. Leave a field empty to include all matching records for that filter.</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => loadGroundingAuditHistory(1)} disabled={loadingGroundingAudit || exportingGroundingHistory} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
              {loadingGroundingAudit ? "Loading..." : "Load audit history"}
            </button>
            <button type="button" onClick={loadGroundingExportPreview} disabled={loadingGroundingPreview || exportingGroundingHistory} className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-semibold text-indigo-700 disabled:opacity-50">
              {loadingGroundingPreview ? "Preparing preview..." : "Preview export"}
            </button>
            <button type="button" onClick={() => exportGroundingHistory("csv")} disabled={!groundingExportPreview || exportingGroundingHistory} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
              {exportingGroundingHistory ? "Exporting..." : "Export CSV"}
            </button>
            <button type="button" onClick={() => exportGroundingHistory("json")} disabled={!groundingExportPreview || exportingGroundingHistory} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
              {exportingGroundingHistory ? "Exporting..." : "Export JSON"}
            </button>
          </div>
        </div>
          {groundingExportPreview && (
            <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
              <h3 className="text-sm font-semibold text-slate-800">Export preview</h3>
              <p className="mt-1 text-xs text-slate-600">Review the matching record counts and filters before downloading. Preview does not create an export file.</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Events</p><p className="text-lg font-semibold">{groundingExportPreview.eventCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Evaluations</p><p className="text-lg font-semibold">{groundingExportPreview.evaluationCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Decisions</p><p className="text-lg font-semibold">{groundingExportPreview.decisionSentenceCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Approved</p><p className="text-lg font-semibold">{groundingExportPreview.approvedCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Flagged</p><p className="text-lg font-semibold">{groundingExportPreview.flaggedCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Corrections</p><p className="text-lg font-semibold">{groundingExportPreview.correctionRequestedCount}</p></div>
              </div>
              <p className="mt-2 text-xs text-slate-600">Filters: {groundingExportPreview.filters.startDate || "Any date"} to {groundingExportPreview.filters.endDate || "Any date"} · Evaluation: {groundingExportPreview.filters.evaluationAuditId || "All"} · Decision: {groundingExportPreview.filters.decisionType}</p>
              <button type="button" onClick={() => setGroundingExportPreview(null)} className="mt-2 text-xs font-semibold text-slate-600 underline">Clear preview</button>
            </div>
          )}
        {groundingAuditHistory.length > 0 ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Evaluations</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.evaluations}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Decisions</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.decisionSentences}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Approved</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.approved}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Flagged</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.flagged}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Corrections</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.corrections}</p></div>
            </div>
            {groundingLatestDecisions.length > 0 && (
              <div className="rounded-lg border border-slate-200 p-3">
                <h3 className="text-sm font-semibold text-slate-800">Latest effective decision per sentence</h3>
                <p className="mt-1 text-xs text-slate-500">This view shows the current decision after applying all recorded revisions. Earlier events remain in the timeline below.</p>
                <div className="mt-2 space-y-2">
                  {groundingLatestDecisions.map((item) => (
                    <div key={item.evaluationAuditId + "-" + item.sentenceNumber} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 p-2">
                      <span className="text-xs text-slate-700">Evaluation #{item.evaluationAuditId} · Sentence {item.sentenceNumber}</span>
                      <span className="text-xs font-semibold text-slate-800">{item.decision.replaceAll("_", " ")} · Audit #{item.auditId}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <select value={groundingAuditTypeFilter} onChange={(event) => setGroundingAuditTypeFilter(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
                <option value="ALL">All events</option>
                <option value="EVALUATIONS">Evaluations only</option>
                <option value="DECISIONS">Decisions only</option>
              </select>
              <input value={groundingAuditSearch} onChange={(event) => setGroundingAuditSearch(event.target.value)} placeholder="Search ID, admin, decision or note" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <span className="self-center text-xs text-slate-500">{filteredGroundingAuditHistory.length} shown / {groundingAuditHistory.length} loaded</span>
            </div>
            {filteredGroundingAuditHistory.length > 0 ? (
              <div className="space-y-2">
            {filteredGroundingAuditHistory.map((item) => (
              <article key={item.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800">{item.action === "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED" ? "Evaluation" : item.action === "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED" ? "Decision revision" : "Initial sentence decision"} #{item.id} · {item.outcome}</p>
                  <p className="text-xs text-slate-500">{item.created_at}</p>
                </div>
                <p className="mt-2 text-xs text-slate-600">Admin ID: {item.actor_user_id ?? "System"}</p>
                {item.action === "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED" ? (
                  <p className="mt-1 text-xs text-slate-600">Method: {item.metadata?.method || "—"} · Evidence chunks: {item.metadata?.evidenceChunkCount ?? "—"} · Sentences: {item.metadata?.sentenceCount ?? "—"} · Needs review: {item.metadata?.needsReviewCount ?? "—"}</p>
                ) : item.action === "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED" ? (
                  <p className="mt-1 text-xs text-slate-600">Evaluation #{item.metadata?.evaluationAuditId ?? item.entity_id} · Sentence {item.metadata?.sentenceNumber ?? "—"} · Revised: {item.metadata?.previousDecision ?? "—"} → {item.metadata?.decision ?? "—"}{item.metadata?.note ? " · Note: " + item.metadata.note : ""}</p>
                ) : (
                  <p className="mt-1 text-xs text-slate-600">Evaluation #{item.metadata?.evaluationAuditId ?? item.entity_id} · Sentence {item.metadata?.sentenceNumber ?? "—"} · Decision: {item.metadata?.decision ?? "—"}{item.metadata?.note ? " · Note: " + item.metadata.note : ""}</p>
                )}
              </article>
            ))}
              </div>
            ) : (
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">No audit events match the selected filters.</p>
            )}
            {groundingAuditPagination && groundingAuditPagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-slate-500">Page {groundingAuditPagination.page} of {groundingAuditPagination.totalPages}</p>
                <div className="flex gap-2">
                  <button type="button" disabled={loadingGroundingAudit || groundingAuditPagination.page <= 1} onClick={() => loadGroundingAuditHistory(groundingAuditPagination.page - 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-50">Previous</button>
                  <button type="button" disabled={loadingGroundingAudit || groundingAuditPagination.page >= groundingAuditPagination.totalPages} onClick={() => loadGroundingAuditHistory(groundingAuditPagination.page + 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-50">Next</button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-500">{loadingGroundingAudit ? "Loading audit records..." : "No grounding audit records loaded. Select Load audit history to view records."}</p>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-900">Admin notifications</h2><span aria-live="polite" aria-label={`${unreadNotificationCount} unread notifications`} className="inline-flex min-w-6 items-center justify-center rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-700">{unreadNotificationCount}</span><p className="w-full mt-1 text-xs text-slate-500">In-app alerts for completed scheduled grounding reports. Automatically refreshes every 30 seconds.</p></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={markAllAdminNotificationsRead} disabled={loadingNotifications || unreadNotificationCount === 0} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40">Mark all as read</button>
            <button type="button" onClick={clearReadAdminNotifications} disabled={loadingNotifications || notificationFilter === "unread" || notificationPagination.total === 0} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-40">Clear read</button>
            <button type="button" onClick={loadAdminNotifications} disabled={loadingNotifications} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{loadingNotifications ? "Loading..." : "Refresh notifications"}</button>
          </div>
        </div>
        <div className="mt-4 rounded-lg border border-slate-200 p-3">
          <h3 className="text-sm font-semibold text-slate-800">Notification preferences</h3>
          <p className="mt-1 text-xs text-slate-500">Choose which in-app notification types you want. Muting pauses notifications for 24 hours.</p>
          <div className="mt-3 space-y-3">
            {notificationPreferences.map((preference) => (
              <div key={preference.notificationType} className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="text-sm font-medium text-slate-700">{preference.label}</p><p className="text-xs text-slate-500">{preference.mutedUntil ? "Muted until " + new Date(preference.mutedUntil).toLocaleString() : preference.enabled ? "Notifications enabled" : "Notifications disabled"}</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={preference.enabled} disabled={savingNotificationPreference} onChange={(event) => saveNotificationPreference(preference.notificationType, event.target.checked, null)} /> Enabled</label>
                  <button type="button" disabled={savingNotificationPreference || !preference.enabled || Boolean(preference.mutedUntil)} onClick={() => saveNotificationPreference(preference.notificationType, true, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString())} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 disabled:opacity-40">Mute 24h</button>
                  {preference.mutedUntil && <button type="button" disabled={savingNotificationPreference} onClick={() => saveNotificationPreference(preference.notificationType, preference.enabled, null)} className="rounded-lg border border-indigo-300 px-2.5 py-1 text-xs font-semibold text-indigo-700 disabled:opacity-40">Unmute</button>}
                </div>
              </div>
            ))}
            {notificationPreferences.length === 0 && <p className="text-xs text-slate-500">Loading notification preferences...</p>}
          </div>
        </div>
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-4 text-xs text-slate-600">
              <span>Pending: <strong>{notificationDeliveryHealth.counts?.pending || 0}</strong></span>
              <span>Delivered: <strong>{notificationDeliveryHealth.counts?.delivered || 0}</strong></span>
              <span>Failed: <strong className="text-rose-700">{notificationDeliveryHealth.counts?.failed || 0}</strong></span>
              <span>Suppressed: <strong>{notificationDeliveryHealth.counts?.suppressed || 0}</strong></span>
            </div>
            <button type="button" onClick={retryFailedNotificationDeliveries} disabled={retryingNotifications || !(notificationDeliveryHealth.counts?.failed > 0)} className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-40">{retryingNotifications ? "Queuing..." : "Retry failed deliveries"}</button>
          </div>
          {(notificationDeliveryHealth.failedItems || []).length > 0 && <ul className="mt-3 space-y-1 border-t border-slate-200 pt-2">{notificationDeliveryHealth.failedItems.map((item) => <li key={item.id} className="text-xs text-slate-600">{item.notification_type} · {item.attempts} attempt(s) · {item.last_error || "Delivery failed"}</li>)}</ul>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Filter notifications">
          {[["all", "All"], ["unread", "Unread"], ["read", "Read"]].map(([filter, label]) => <button key={filter} type="button" onClick={() => changeNotificationFilter(filter)} aria-pressed={notificationFilter === filter} className={"rounded-lg border px-3 py-1.5 text-xs font-semibold " + (notificationFilter === filter ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-slate-300 text-slate-600")}>{label}{filter === "unread" ? " (" + unreadNotificationCount + ")" : ""}</button>)}
          <span className="ml-auto text-xs text-slate-500">{notificationPagination.total} notification(s)</span>
        </div>
        {adminNotifications.length > 0 ? <div className="mt-3 space-y-2">{adminNotifications.map((notification) => <article key={notification.id} className={"rounded-lg border p-3 " + (notification.isRead ? "border-slate-200 bg-white" : "border-indigo-200 bg-indigo-50/40")}>
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-slate-800">{notification.title}</p><p className="mt-1 text-xs text-slate-600">{notification.message}</p><p className="mt-1 text-xs text-slate-400">{notification.createdAt}</p></div>
          {!notification.isRead && <button type="button" onClick={() => markAdminNotificationRead(notification.id)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700">Mark as read</button>}</div>
          {notification.metadata?.scheduleId && notification.metadata?.reportRunId && <div className="mt-2 flex flex-wrap items-center gap-2"><p className="text-xs text-slate-500">Schedule #{notification.metadata.scheduleId} · Report #{notification.metadata.reportRunId}</p><button type="button" onClick={() => openGroundingReport(notification.metadata.scheduleId, notification.metadata.reportRunId)} disabled={loadingSelectedReport} className="rounded-lg border border-indigo-300 px-2.5 py-1 text-xs font-semibold text-indigo-700 disabled:opacity-50">{loadingSelectedReport ? "Opening..." : "Open report"}</button></div>}
        </article>)}</div> : <p className="mt-3 text-xs text-slate-500">{notificationFilter === "all" ? "No notifications yet." : "No " + notificationFilter + " notifications."}</p>}
        {notificationPagination.totalPages > 1 && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><p className="text-xs text-slate-500">Page {notificationPagination.page} of {notificationPagination.totalPages}</p><div className="flex gap-2"><button type="button" onClick={() => changeNotificationPage(notificationPage - 1)} disabled={notificationPage <= 1 || loadingNotifications} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold disabled:opacity-40">Previous</button><button type="button" onClick={() => changeNotificationPage(notificationPage + 1)} disabled={notificationPage >= notificationPagination.totalPages || loadingNotifications} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold disabled:opacity-40">Next</button></div></div>}
      </section>

      {selectedGroundingReport && <section className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold text-slate-900">Grounding report #{selectedGroundingReport.id}</h2><p className="mt-1 text-xs text-slate-500">Schedule #{selectedGroundingReport.scheduleId} · Generated {selectedGroundingReport.createdAt}</p></div>
          <button type="button" onClick={() => setSelectedGroundingReport(null)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">Close report</button></div>
        <p className="mt-3 text-xs text-slate-600">Period: {selectedGroundingReport.periodStart} to {selectedGroundingReport.periodEnd}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[["Events", selectedGroundingReport.report?.eventCount], ["Evaluations", selectedGroundingReport.report?.evaluationCount], ["Decisions", selectedGroundingReport.report?.decisionSentenceCount], ["Approved", selectedGroundingReport.report?.approvedCount], ["Flagged", selectedGroundingReport.report?.flaggedCount], ["Corrections", selectedGroundingReport.report?.correctionRequestedCount]].map(([label, value]) => <div key={label} className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-semibold text-slate-900">{Number(value || 0).toLocaleString()}</p></div>)}
        </div>
        <p className="mt-3 text-xs text-slate-500">This report contains aggregate counts only; original prompts and answers are not included.</p>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => exportGroundingReport(selectedGroundingReport.scheduleId, selectedGroundingReport.id, "csv")} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">Download CSV</button><button type="button" onClick={() => exportGroundingReport(selectedGroundingReport.scheduleId, selectedGroundingReport.id, "json")} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">Download JSON</button></div>
      </section>}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-slate-900">Scheduled grounding review reports</h2><p className="mt-1 text-xs text-slate-500">Generate periodic in-app report snapshots from grounding audit events. Schedule times are UTC; no email is sent.</p></div>
          <button type="button" onClick={loadGroundingReportSchedules} disabled={loadingReportSchedules} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{loadingReportSchedules ? "Loading..." : "Load schedules"}</button>
        </div>
        <form onSubmit={createGroundingReportSchedule} className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-medium text-slate-600">Schedule name<input required minLength={2} maxLength={100} value={reportScheduleForm.name} onChange={(event) => setReportScheduleForm((current) => ({ ...current, name: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"/></label>
          <label className="text-xs font-medium text-slate-600">Frequency<select value={reportScheduleForm.frequency} onChange={(event) => setReportScheduleForm((current) => ({ ...current, frequency: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></select></label>
          <label className="text-xs font-medium text-slate-600">Run time (UTC)<input required type="time" value={reportScheduleForm.runAtUtc} onChange={(event) => setReportScheduleForm((current) => ({ ...current, runAtUtc: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"/></label>
          {reportScheduleForm.frequency === "WEEKLY" && <label className="text-xs font-medium text-slate-600">Day of week<select value={reportScheduleForm.dayOfWeek} onChange={(event) => setReportScheduleForm((current) => ({ ...current, dayOfWeek: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"><option value="0">Sunday</option><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option></select></label>}
          {reportScheduleForm.frequency === "MONTHLY" && <label className="text-xs font-medium text-slate-600">Day of month<select value={reportScheduleForm.dayOfMonth} onChange={(event) => setReportScheduleForm((current) => ({ ...current, dayOfMonth: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm">{Array.from({ length: 28 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label>}
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 sm:col-span-2 lg:col-span-4"><input type="checkbox" checked={reportScheduleForm.notifyInApp !== false} onChange={(event) => setReportScheduleForm((current) => ({ ...current, notifyInApp: event.target.checked }))}/> Notify Master Admin in-app when each report is ready</label>
          <p className="text-xs text-slate-500 sm:col-span-2 lg:col-span-4">Weekly schedules use Sunday–Saturday. Monthly schedules use days 1–28 to avoid missing dates in shorter months. The worker checks for due schedules every minute while the backend is running.</p>
          <div className="sm:col-span-2 lg:col-span-4"><button type="submit" disabled={loadingReportSchedules} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Create report schedule</button></div>
        </form>
        {groundingReportSchedules.length > 0 ? <div className="mt-4 space-y-2">{groundingReportSchedules.map((schedule) => <article key={schedule.id} className="rounded-lg border border-slate-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold text-slate-800">{schedule.name}</p><p className="mt-1 text-xs text-slate-500">{schedule.frequency} · {schedule.runAtUtc} UTC · Next: {schedule.nextRunAt}</p><p className="text-xs text-slate-500">Last run: {schedule.lastRunAt || "Not yet generated"}</p></div>
          <div className="flex flex-wrap gap-2"><span className={"rounded-full px-2 py-1 text-xs font-semibold " + (schedule.isEnabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")}>{schedule.isEnabled ? "Active" : "Paused"}</span><button type="button" onClick={() => toggleGroundingReportSchedule(schedule)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700">{schedule.isEnabled ? "Pause" : "Resume"}</button><button type="button" onClick={() => toggleReportNotifications(schedule)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700">{schedule.notifyInApp ? "Notifications on" : "Notifications off"}</button><button type="button" onClick={() => loadGroundingReportRuns(schedule.id)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700">View reports</button></div></div>
          {groundingReportRuns[schedule.id] && <div className="mt-3 space-y-2">{groundingReportRuns[schedule.id].length ? groundingReportRuns[schedule.id].map((run) => <div key={run.id} className="rounded-md bg-slate-50 p-2"><p className="text-xs font-semibold text-slate-700">Report #{run.id} · {run.createdAt}</p><p className="text-xs text-slate-500">Period: {run.periodStart} to {run.periodEnd}</p><p className="mt-1 text-xs text-slate-700">Events: {run.report.eventCount} · Evaluations: {run.report.evaluationCount} · Decisions: {run.report.decisionSentenceCount} · Approved: {run.report.approvedCount} · Flagged: {run.report.flaggedCount} · Corrections: {run.report.correctionRequestedCount}</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => exportGroundingReport(schedule.id, run.id, "csv")} className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700">Download CSV</button><button type="button" onClick={() => exportGroundingReport(schedule.id, run.id, "json")} className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700">Download JSON</button></div></div>) : <p className="text-xs text-slate-500">No reports generated yet.</p>}</div>}
        </article>)}</div> : <p className="mt-3 text-xs text-slate-500">Load schedules to view existing report schedules.</p>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">RAG retrieval quality evaluation</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">Compare retrieved Published Knowledge document IDs against a labelled test set. Metrics evaluate retrieval ranking, not answer correctness or hallucination rate. Maximum 20 queries per run.</p>
        <form onSubmit={runRetrievalEvaluation} className="mt-3 space-y-3">
          <label className="block text-xs font-semibold text-slate-700" htmlFor="retrieval-evaluation-cases">Evaluation cases (JSON)</label>
          <textarea id="retrieval-evaluation-cases" required rows={8} maxLength={20000} value={retrievalCases} onChange={(event) => setRetrievalCases(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-slate-700" htmlFor="retrieval-evaluation-k">Top K</label>
            <input id="retrieval-evaluation-k" type="number" min="1" max="10" value={retrievalK} onChange={(event) => setRetrievalK(event.target.value)} className="w-20 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <button type="submit" disabled={evaluatingRetrieval} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{evaluatingRetrieval ? "Evaluating..." : "Run retrieval evaluation"}</button>
          </div>
        </form>
        {retrievalEvaluation && <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(retrievalEvaluation.metrics).map(([key, value]) => <div key={key} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{key}</p><p className="mt-1 text-lg font-semibold text-slate-900">{(value * 100).toFixed(1)}%</p></div>)}
          </div>
          <p className="text-xs text-slate-500">{retrievalEvaluation.caseCount} queries evaluated at K={retrievalEvaluation.k}. MRR is displayed as a percentage-equivalent for easier comparison.</p>
          <div className="space-y-2">{retrievalEvaluation.results.map((item) => <article key={item.caseNumber} className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-700">Case {item.caseNumber} · {item.hit ? "Hit" : "Miss"}</p><p className="mt-1 text-sm text-slate-800">{item.query}</p><p className="mt-1 text-xs text-slate-500">Relevant: {item.relevantDocumentIds.join(", ")} · Retrieved: {item.retrievedDocumentIds.join(", ") || "None"}</p></article>)}</div>
        </div>}
      </section>
    </AdminPageContainer>
  );
}
