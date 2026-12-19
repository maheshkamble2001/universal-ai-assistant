import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingProgress from "../../../components/common/LoadingProgress";

const STATUSES = [
  ["ALL", "All statuses"], ["TODO", "To do"], ["IN_PROGRESS", "In progress"],
  ["BLOCKED", "Blocked"], ["DONE", "Done"], ["CANCELLED", "Cancelled"],
];
const PRIORITIES = [["ALL", "All priorities"], ["LOW", "Low"], ["NORMAL", "Normal"], ["HIGH", "High"], ["URGENT", "Urgent"]];
const EMPTY_FORM = { title: "", description: "", categoryId: "", parentTaskId: "", status: "TODO", priority: "NORMAL", dueAt: "" };
const CLASSIFICATION_TYPES = [
  ["professions", "Profession"], ["roles", "Role"], ["designations", "Designation"], ["skills", "Skill"], ["expertise", "Expertise"],
  ["categories", "Work Category"], ["responsibilities", "Responsibility"], ["departments", "Department"], ["businesses", "Business"], ["industries", "Industry"],
  ["requirements", "Requirement"], ["goals", "Goal"], ["objectives", "Objective"], ["projects", "Project"], ["clients", "Client"],
  ["processes", "Process"], ["workflows", "Workflow"], ["locations", "Location"], ["resources", "Resource"], ["tools", "Tool"],
];
const fieldClass = "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary";

function displayDate(value) {
  if (!value) return "No due date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "No due date" : date.toLocaleDateString();
}

async function fetchAllClassificationRecords(type) {
  const first = await apiRequest(`/classifications/${type}?page=1&limit=100&status=ACTIVE`);
  if (!first?.success) throw new Error(first?.message || "Unable to load classification records.");
  const records = Array.isArray(first.data) ? [...first.data] : [];
  const totalPages = Math.max(1, Number(first.pagination?.totalPages) || 1);
  for (let page = 2; page <= totalPages; page += 1) {
    const result = await apiRequest(`/classifications/${type}?page=${page}&limit=100&status=ACTIVE`);
    if (!result?.success) throw new Error(result?.message || `Unable to load classification records (page ${page}).`);
    if (Array.isArray(result.data)) records.push(...result.data);
  }
  return records;
}

export default function TaskManagementPage() {
  const { collectionId } = useParams();
  const [collection, setCollection] = useState(null);
  const [categories, setCategories] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalRecords: 0 });
  const [filters, setFilters] = useState({ search: "", status: "ALL", priority: "ALL", classificationType: "", classificationId: "" });
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [createClassificationType, setCreateClassificationType] = useState("professions");
  const [createClassificationId, setCreateClassificationId] = useState("");
  const [createClassificationRecords, setCreateClassificationRecords] = useState([]);
  const [createClassificationRelationship, setCreateClassificationRelationship] = useState("RELATED_TO");
  const [createClassificationLoading, setCreateClassificationLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [classificationTask, setClassificationTask] = useState(null);
  const [classificationLinks, setClassificationLinks] = useState([]);
  const [classificationSuggestions, setClassificationSuggestions] = useState([]);
  const [classificationLabels, setClassificationLabels] = useState({});
  const [classificationRecords, setClassificationRecords] = useState([]);
  const [classificationType, setClassificationType] = useState("professions");
  const [classificationRecordId, setClassificationRecordId] = useState("");
  const [classificationRelationship, setClassificationRelationship] = useState("RELATED_TO");
  const [classificationRelationshipDrafts, setClassificationRelationshipDrafts] = useState({});
  const [classificationBusy, setClassificationBusy] = useState(false);
  const [contextTask, setContextTask] = useState(null);
  const [contextForm, setContextForm] = useState({ purpose: "", method: "", plannedStartAt: "", plannedEndAt: "", timezone: "Asia/Kolkata", locationType: "OTHER", locationName: "", locationAddress: "", recurrence: "NONE", customRecurrence: "", estimatedDurationMinutes: "" });
  const [contextBusy, setContextBusy] = useState(false);
  const [activityTask, setActivityTask] = useState(null);
  const [activityLogs, setActivityLogs] = useState([]);
  const [activityForm, setActivityForm] = useState({ eventType: "NOTE", note: "", locationName: "" });
  const [activityBusy, setActivityBusy] = useState(false);
  const [timelineTask, setTimelineTask] = useState(null);
  const [timelineData, setTimelineData] = useState(null);
  const [timelineBusy, setTimelineBusy] = useState(false);
  const [executionHistory, setExecutionHistory] = useState([]);
  const [executionHistoryPagination, setExecutionHistoryPagination] = useState({ page: 1, totalPages: 1, totalRecords: 0 });
  const [executionHistoryLoadingMore, setExecutionHistoryLoadingMore] = useState(false);
  const [queueItems, setQueueItems] = useState([]);
  const [queueCounts, setQueueCounts] = useState({});
  const [queueFilter, setQueueFilter] = useState("ALL");
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueActionTaskId, setQueueActionTaskId] = useState(null);
  const [queueError, setQueueError] = useState("");
  const [queueExecutionTaskId, setQueueExecutionTaskId] = useState(null);
  const [retryingExecutionId, setRetryingExecutionId] = useState(null);
  const [resourceExecutionPlan, setResourceExecutionPlan] = useState(null);
  const [taskReadiness, setTaskReadiness] = useState(null);
  const [executionPanelErrors, setExecutionPanelErrors] = useState([]);
  const [hierarchyTask, setHierarchyTask] = useState(null);
  const [hierarchyData, setHierarchyData] = useState(null);
  const [hierarchyBusy, setHierarchyBusy] = useState(false);
  const [assignmentTask, setAssignmentTask] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [assigneeUserId, setAssigneeUserId] = useState("");
  const [assignmentRole, setAssignmentRole] = useState("COLLABORATOR");
  const [assignmentBusy, setAssignmentBusy] = useState(false);
  const [dependencyTask, setDependencyTask] = useState(null);
  const [dependencies, setDependencies] = useState([]);
  const [dependencyForm, setDependencyForm] = useState({ dependsOnTaskId: "", dependencyType: "BLOCKS" });
  const [dependencyBusy, setDependencyBusy] = useState(false);

  const loadTasks = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: String(page), limit: "20", status: filters.status, priority: filters.priority });
      if (filters.search.trim()) query.set("search", filters.search.trim());
      if (filters.classificationType && filters.classificationId.trim()) { query.set("classificationType", filters.classificationType); query.set("classificationId", filters.classificationId.trim()); }
      const [collectionResult, categoryResult, taskResult] = await Promise.all([
        apiRequest(`/task-collections/${collectionId}`),
        apiRequest(`/task-collections/${collectionId}/categories?status=ACTIVE`),
        apiRequest(`/task-collections/${collectionId}/tasks?${query.toString()}`),
      ]);
      if (!collectionResult?.success) throw new Error(collectionResult?.message || "Unable to load collection.");
      if (!categoryResult?.success) throw new Error(categoryResult?.message || "Unable to load categories.");
      if (!taskResult?.success) throw new Error(taskResult?.message || "Unable to load tasks.");
      setCollection(collectionResult.data);
      setCategories(Array.isArray(categoryResult.data) ? categoryResult.data : []);
      setTasks(Array.isArray(taskResult.data) ? taskResult.data : []);
      setPagination(taskResult.pagination || { page, totalPages: 1, totalRecords: (taskResult.data || []).length });
    } catch (requestError) {
      setError(requestError.message || "Unable to load task management.");
    } finally {
      setLoading(false);
    }
  }, [collectionId, filters]);

  useEffect(() => { loadTasks(1); }, [loadTasks]);

  function startCreate() {
    setEditingTaskId(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id ? String(categories[0].id) : "" });
    setShowForm(true);
    setError("");
    setNotice("");
    loadCreateClassificationRecords(createClassificationType).catch(requestError => setError(requestError.message || "Unable to load classification records."));
  }

  function startEdit(task) {
    setEditingTaskId(task.id);
    setForm({
      title: task.title || "",
      description: task.description || "",
      categoryId: String(task.category_id ?? task.categoryId ?? ""),
      parentTaskId: task.parent_task_id ? String(task.parent_task_id) : "",
      status: task.status || "TODO",
      priority: task.priority || "NORMAL",
      dueAt: task.due_at || task.dueAt ? new Date(task.due_at || task.dueAt).toISOString().slice(0, 10) : "",
    });
    setShowForm(true);
    setError("");
    setNotice("");
  }

  async function loadClassificationRecords(type) {
    const records = await fetchAllClassificationRecords(type);
    const domainKey = collection?.domain_key;
    setClassificationRecords(domainKey ? records.filter(record => {
      let attrs = record.attributes_json || {};
      if (typeof attrs === "string") { try { attrs = JSON.parse(attrs); } catch { attrs = {}; } }
      return attrs.domainKey === domainKey;
    }) : records);
    setClassificationRecordId("");
  }

  async function openClassificationLinks(task) {
    setError("");
    setNotice("");
    setClassificationTask(task);
    setClassificationBusy(true);
    try {
      const [result, suggestionResult] = await Promise.all([
        apiRequest(`/task-collections/${collectionId}/tasks/${task.id}/classifications`),
        apiRequest(`/task-collections/${collectionId}/tasks/${task.id}/classification-suggestions`),
      ]);
      if (!result?.success) throw new Error(result?.message || "Unable to load task classifications.");
      const links = Array.isArray(result.data) ? result.data : [];
      setClassificationLinks(links);
      setClassificationSuggestions(suggestionResult?.success && Array.isArray(suggestionResult.data) ? suggestionResult.data : []);
      if (!suggestionResult?.success) setNotice("Suggestions are temporarily unavailable; you can still link records manually.");
      setClassificationRelationshipDrafts(Object.fromEntries(links.map(link => [String(link.id), link.relationship_type || "RELATED_TO"])));
      const types = [...new Set(links.map(link => link.classification_type).filter(Boolean))];
      const labelEntries = await Promise.all(types.map(async type => {
        try {
          const records = await fetchAllClassificationRecords(type);
          return [type, Object.fromEntries(records.map(record => [String(record.id), record.name]))];
        } catch {
          return [type, {}];
        }
      }));
      setClassificationLabels(Object.fromEntries(labelEntries));
      await loadClassificationRecords("professions");
    } catch (requestError) {
      setError(requestError.message || "Unable to load task classifications.");
      setClassificationTask(null);
    } finally { setClassificationBusy(false); }
  }

  async function changeClassificationType(type) {
    setClassificationType(type);
    setClassificationBusy(true);
    try { await loadClassificationRecords(type); }
    catch (requestError) { setError(requestError.message || "Unable to load classification records."); }
    finally { setClassificationBusy(false); }
  }

  async function addClassificationLink(event) {
    event.preventDefault();
    if (!classificationTask || !classificationRecordId || classificationBusy) return;
    setClassificationBusy(true);
    setError("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${classificationTask.id}/classifications`, {
        method: "POST",
        body: { classificationType, classificationId: Number(classificationRecordId), relationshipType: classificationRelationship },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to link classification.");
      setClassificationLinks(Array.isArray(result.data) ? result.data : []);
      setClassificationSuggestions(current => current.filter(item => !(item.classificationType === classificationType && String(item.classificationId) === String(classificationRecordId))));
      setNotice("Classification linked to task.");
      setClassificationRecordId("");
    } catch (requestError) { setError(requestError.message || "Unable to link classification."); }
    finally { setClassificationBusy(false); }
  }

  async function acceptClassificationSuggestion(suggestion) {
    if (!classificationTask || classificationBusy) return;
    setClassificationBusy(true);
    setError("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${classificationTask.id}/classifications`, {
        method: "POST",
        body: { classificationType: suggestion.classificationType, classificationId: suggestion.classificationId, relationshipType: classificationRelationship },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to link suggested classification.");
      setClassificationLinks(Array.isArray(result.data) ? result.data : []);
      setClassificationLabels(current => ({ ...current, [suggestion.classificationType]: { ...(current[suggestion.classificationType] || {}), [String(suggestion.classificationId)]: suggestion.name } }));
      setClassificationSuggestions(current => current.filter(item => !(item.classificationType === suggestion.classificationType && String(item.classificationId) === String(suggestion.classificationId))));
      setNotice("Linked " + suggestion.name + " to this task.");
    } catch (requestError) { setError(requestError.message || "Unable to link suggested classification."); }
    finally { setClassificationBusy(false); }
  }

  async function updateClassificationRelationship(link) {
    if (!classificationTask || classificationBusy) return;
    const relationshipType = classificationRelationshipDrafts[String(link.id)] || link.relationship_type;
    if (!relationshipType || relationshipType === link.relationship_type) return;
    setClassificationBusy(true);
    setError("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${classificationTask.id}/classifications/${link.id}`, { method: "PATCH", body: { relationshipType } });
      if (!result?.success) throw new Error(result?.message || "Unable to update classification relationship.");
      const updated = Array.isArray(result.data) ? result.data : [];
      setClassificationLinks(updated);
      setClassificationRelationshipDrafts(Object.fromEntries(updated.map(item => [String(item.id), item.relationship_type || "RELATED_TO"])));
      setNotice("Classification relationship updated.");
    } catch (requestError) { setError(requestError.message || "Unable to update classification relationship."); }
    finally { setClassificationBusy(false); }
  }

  async function archiveClassificationLink(link) {
    if (!classificationTask || classificationBusy) return;
    setClassificationBusy(true);
    setError("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${classificationTask.id}/classifications/${link.id}`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to remove classification link.");
      setClassificationLinks(Array.isArray(result.data) ? result.data : []);
      setNotice("Classification link archived.");
    } catch (requestError) { setError(requestError.message || "Unable to remove classification link."); }
    finally { setClassificationBusy(false); }
  }

  async function openTaskContext(task) {
    setContextTask(task); setContextBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${task.id}/context`);
      if (!result?.success) throw new Error(result?.message || "Unable to load task context.");
      const value = result.data || {};
      setContextForm({
        purpose: value.purpose || "", method: value.method || "",
        plannedStartAt: value.planned_start_at ? new Date(value.planned_start_at).toISOString().slice(0,16) : "",
        plannedEndAt: value.planned_end_at ? new Date(value.planned_end_at).toISOString().slice(0,16) : "",
        timezone: value.timezone || "Asia/Kolkata", locationType: value.location_type || "OTHER",
        locationName: value.location_name || "", locationAddress: value.location_address || "",
        recurrence: value.recurrence || "NONE", customRecurrence: value.custom_recurrence || "",
        estimatedDurationMinutes: value.estimated_duration_minutes ? String(value.estimated_duration_minutes) : "",
      });
    } catch (requestError) { setError(requestError.message || "Unable to load task context."); setContextTask(null); }
    finally { setContextBusy(false); }
  }

  async function saveTaskContext(event) {
    event.preventDefault(); if (!contextTask || contextBusy) return;
    setContextBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${contextTask.id}/context`, {
        method: "PUT", body: { ...contextForm, plannedStartAt: contextForm.plannedStartAt ? new Date(contextForm.plannedStartAt).toISOString() : null, plannedEndAt: contextForm.plannedEndAt ? new Date(contextForm.plannedEndAt).toISOString() : null, estimatedDurationMinutes: contextForm.estimatedDurationMinutes || null },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to save task context.");
      setNotice("Task context saved."); setContextTask(null);
    } catch (requestError) { setError(requestError.message || "Unable to save task context."); }
    finally { setContextBusy(false); }
  }

  async function removeTaskContext() {
    if (!contextTask || contextBusy) return;
    setContextBusy(true); setError("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${contextTask.id}/context`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to remove task context.");
      setNotice("Task context removed."); setContextTask(null);
    } catch (requestError) { setError(requestError.message || "Unable to remove task context."); }
    finally { setContextBusy(false); }
  }

  async function openTaskActivity(task) {
    setActivityTask(task); setActivityBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${task.id}/activity?limit=50`);
      if (!result?.success) throw new Error(result?.message || "Unable to load task activity.");
      setActivityLogs(Array.isArray(result.data) ? result.data : []);
    } catch (requestError) { setError(requestError.message || "Unable to load task activity."); setActivityTask(null); }
    finally { setActivityBusy(false); }
  }

  const loadExecutionQueue = useCallback(async () => {
    if (!collectionId) return;
    setQueueLoading(true);
    setQueueError("");
    try {
      const result = await apiRequest("/task-collections/execution-queue?collectionId=" + collectionId + "&status=" + queueFilter + "&page=1&limit=100");
      if (!result?.success) throw new Error(result?.message || "Unable to load execution queue.");
      setQueueItems(Array.isArray(result.data) ? result.data : []);
      setQueueCounts(result.counts || {});
    } catch (requestError) {
      setQueueError(requestError.message || "Unable to load execution queue.");
    } finally { setQueueLoading(false); }
  }, [collectionId, queueFilter]);

  useEffect(() => { loadExecutionQueue(); }, [loadExecutionQueue]);

  async function executeQueueTask(task) {
    if (!task || queueExecutionTaskId !== null) return;
    setQueueExecutionTaskId(task.id);
    setQueueError("");
    try {
      const readiness = await apiRequest("/task-collections/tasks/" + task.id + "/execution-readiness");
      if (!readiness?.success) throw new Error(readiness?.message || "Unable to check task readiness.");
      if (!readiness.data?.eligible) {
        const blockers = (readiness.data?.blockers || []).map(item => item.title + " (" + item.status + ")");
        throw new Error("Task is not ready to execute." + (blockers.length ? " Blockers: " + blockers.join(", ") : ""));
      }
      const result = await apiRequest("/task-collections/tasks/" + task.id + "/execute", { method: "POST", body: {} });
      if (!result?.success) throw new Error(result?.message || "AI execution could not be started.");
      setNotice("AI execution started for " + task.title + ".");
      await loadExecutionQueue();
      await openTaskTimeline(task);
    } catch (requestError) {
      setQueueError(requestError.message || "Unable to execute this task.");
    } finally { setQueueExecutionTaskId(null); }
  }

  async function runQueueAction(task, action) {
    setQueueActionTaskId(task.id);
    setQueueError("");
    try {
      const result = await apiRequest("/task-collections/tasks/" + task.id + "/queue-action", { method: "POST", body: { action } });
      if (!result?.success) throw new Error(result?.message || "Unable to update execution queue.");
      setNotice(task.title + " — " + action.toLowerCase() + " successful.");
      await Promise.all([loadExecutionQueue(), loadTasks(pagination.page || 1)]);
    } catch (requestError) {
      setQueueError(requestError.message || "Unable to update execution queue.");
    } finally { setQueueActionTaskId(null); }
  }

  async function loadMoreExecutionHistory() {
    if (!timelineTask || executionHistoryLoadingMore || executionHistoryPagination.page >= executionHistoryPagination.totalPages) return;
    const nextPage = executionHistoryPagination.page + 1;
    setExecutionHistoryLoadingMore(true);
    try {
      const result = await apiRequest("/task-collections/tasks/" + timelineTask.id + "/execution-history?page=" + nextPage + "&limit=20");
      if (!result?.success) throw new Error(result?.message || "Unable to load more execution history.");
      setExecutionHistory(current => [...current, ...(Array.isArray(result.data) ? result.data : [])]);
      setExecutionHistoryPagination(result.pagination || { ...executionHistoryPagination, page: nextPage });
    } catch (requestError) {
      setExecutionPanelErrors(current => [...current.filter(item => !item.startsWith("Execution history:")), "Execution history: " + (requestError.message || "Unable to load more history.")]);
    } finally { setExecutionHistoryLoadingMore(false); }
  }

  async function retryTaskExecution(run) {
    if (!timelineTask || retryingExecutionId || String(run.status || "").toUpperCase() !== "FAILED") return;
    setRetryingExecutionId(run.id);
    setExecutionPanelErrors(current => current.filter(item => !item.startsWith("Retry:")));
    try {
      const result = await apiRequest("/task-collections/execution-history/" + run.id + "/retry", { method: "POST" });
      if (!result?.success) throw new Error(result?.message || "Unable to retry this execution.");
      const nextRun = result.data;
      if (nextRun) {
        setExecutionHistory(current => [nextRun, ...current.filter(item => String(item.id) !== String(nextRun.id))]);
        setExecutionHistoryPagination(current => ({ ...current, totalRecords: current.totalRecords + 1 }));
        const refreshedTimeline = await apiRequest(`/task-collections/${collectionId}/tasks/${timelineTask.id}/timeline`);
        if (refreshedTimeline?.success) setTimelineData(refreshedTimeline.data);
      }
    } catch (requestError) {
      setExecutionPanelErrors(current => [...current.filter(item => !item.startsWith("Retry:")), "Retry: " + (requestError.message || "Unable to retry execution.")]);
    } finally { setRetryingExecutionId(null); }
  }

  async function openTaskTimeline(task) {
    setTimelineTask(task); setTimelineBusy(true); setTimelineData(null);
    setExecutionHistory([]); setExecutionHistoryPagination({ page: 1, totalPages: 1, totalRecords: 0 }); setResourceExecutionPlan(null); setTaskReadiness(null); setExecutionPanelErrors([]); setError("");
    const requests = await Promise.allSettled([
      apiRequest(`/task-collections/${collectionId}/tasks/${task.id}/timeline`),
      apiRequest(`/task-collections/tasks/${task.id}/execution-history?page=1&limit=20`),
      apiRequest(`/task-collections/tasks/${task.id}/resource-execution-plan`),
      apiRequest(`/task-collections/tasks/${task.id}/execution-readiness`),
    ]);
    const [timelineResult, historyResult, resourceResult, readinessResult] = requests;
    if (timelineResult.status === "fulfilled" && timelineResult.value?.success) {
      setTimelineData(timelineResult.value.data);
    } else {
      const reason = timelineResult.status === "rejected" ? timelineResult.reason : new Error(timelineResult.value?.message || "Unable to load task timeline.");
      setError(reason?.message || "Unable to load task timeline.");
      setTimelineTask(null);
    }
    if (historyResult.status === "fulfilled" && historyResult.value?.success) {
      setExecutionHistory(Array.isArray(historyResult.value.data) ? historyResult.value.data : []);
      setExecutionHistoryPagination(historyResult.value.pagination || { page: 1, totalPages: 1, totalRecords: (historyResult.value.data || []).length });
    } else {
      const reason = historyResult.status === "rejected" ? historyResult.reason : new Error(historyResult.value?.message || "Execution history unavailable.");
      setExecutionPanelErrors(current => [...current, `Execution history: ${reason?.message || "unavailable"}`]);
    }
    if (resourceResult.status === "fulfilled" && resourceResult.value?.success) {
      setResourceExecutionPlan(resourceResult.value.data);
    } else {
      const reason = resourceResult.status === "rejected" ? resourceResult.reason : new Error(resourceResult.value?.message || "Resource execution plan unavailable.");
      setExecutionPanelErrors(current => [...current, `Resource plan: ${reason?.message || "unavailable"}`]);
    }
    if (readinessResult.status === "fulfilled" && readinessResult.value?.success) {
      setTaskReadiness(readinessResult.value.data);
    } else {
      const reason = readinessResult.status === "rejected" ? readinessResult.reason : new Error(readinessResult.value?.message || "Task readiness unavailable.");
      setExecutionPanelErrors(current => [...current, `Task readiness: ${reason?.message || "unavailable"}`]);
    }
    setTimelineBusy(false);
  }

  async function openTaskDependencies(task) {
    setDependencyTask(task); setDependencyBusy(true); setDependencies([]); setError("");
    setDependencyForm({ dependsOnTaskId: "", dependencyType: "BLOCKS" });
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${task.id}/dependencies`);
      if (!result?.success) throw new Error(result?.message || "Unable to load task dependencies.");
      setDependencies(Array.isArray(result.data) ? result.data : []);
    } catch (requestError) { setError(requestError.message || "Unable to load task dependencies."); setDependencyTask(null); }
    finally { setDependencyBusy(false); }
  }

  async function saveTaskDependency(event) {
    event.preventDefault();
    if (!dependencyTask || !dependencyForm.dependsOnTaskId || dependencyBusy) return;
    setDependencyBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${dependencyTask.id}/dependencies`, {
        method: "POST", body: { dependsOnTaskId: Number(dependencyForm.dependsOnTaskId), dependencyType: dependencyForm.dependencyType },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to save task dependency.");
      setDependencies(Array.isArray(result.data) ? result.data : []);
      setDependencyForm({ dependsOnTaskId: "", dependencyType: "BLOCKS" });
      setNotice("Task dependency saved.");
    } catch (requestError) { setError(requestError.message || "Unable to save task dependency."); }
    finally { setDependencyBusy(false); }
  }

  async function removeTaskDependency(dependency) {
    if (!dependencyTask || dependencyBusy) return;
    setDependencyBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${dependencyTask.id}/dependencies/${dependency.id}`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to remove task dependency.");
      setDependencies(Array.isArray(result.data) ? result.data : []);
      setNotice("Task dependency removed.");
    } catch (requestError) { setError(requestError.message || "Unable to remove task dependency."); }
    finally { setDependencyBusy(false); }
  }

  async function openTaskHierarchy(task) {
    setHierarchyTask(task); setHierarchyBusy(true); setHierarchyData(null); setError("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${task.id}/hierarchy`);
      if (!result?.success) throw new Error(result?.message || "Unable to load subtasks.");
      setHierarchyData(result.data);
    } catch (requestError) { setError(requestError.message || "Unable to load subtasks."); setHierarchyTask(null); }
    finally { setHierarchyBusy(false); }
  }

  async function addTaskActivity(event) {
    event.preventDefault(); if (!activityTask || activityBusy) return;
    setActivityBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${activityTask.id}/activity`, { method: "POST", body: activityForm });
      if (!result?.success) throw new Error(result?.message || "Unable to record task activity.");
      setActivityLogs(current => [result.data, ...current].slice(0, 50));
      setActivityForm({ eventType: "NOTE", note: "", locationName: "" });
      setNotice("Task activity recorded.");
    } catch (requestError) { setError(requestError.message || "Unable to record task activity."); }
    finally { setActivityBusy(false); }
  }

  async function openAssignments(task) {
    setError("");
    setNotice("");
    setAssignmentTask(task);
    setAssignmentBusy(true);
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${task.id}/assignments`);
      if (!result?.success) throw new Error(result?.message || "Unable to load task assignments.");
      setAssignments(Array.isArray(result.data) ? result.data : []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load task assignments.");
      setAssignmentTask(null);
    } finally { setAssignmentBusy(false); }
  }

  async function addAssignment(event) {
    event.preventDefault();
    if (!assignmentTask || !assigneeUserId || assignmentBusy) return;
    setAssignmentBusy(true);
    setError("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${assignmentTask.id}/assignments`, {
        method: "POST", body: { assigneeUserId: Number(assigneeUserId), assignmentRole },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to assign task.");
      setAssignments(Array.isArray(result.data) ? result.data : []);
      setAssigneeUserId("");
      setNotice("Task assigned successfully.");
    } catch (requestError) { setError(requestError.message || "Unable to assign task."); }
    finally { setAssignmentBusy(false); }
  }

  async function removeAssignment(assignment) {
    if (!assignmentTask || assignmentBusy) return;
    setAssignmentBusy(true);
    setError("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${assignmentTask.id}/assignments/${assignment.id}`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to remove assignment.");
      setAssignments(Array.isArray(result.data) ? result.data : []);
      setNotice("Task assignment removed.");
    } catch (requestError) { setError(requestError.message || "Unable to remove assignment."); }
    finally { setAssignmentBusy(false); }
  }

  async function loadCreateClassificationRecords(type) {
    setCreateClassificationLoading(true);
    setCreateClassificationId("");
    try {
      const records = await fetchAllClassificationRecords(type);
      const domainKey = collection?.domain_key;
      setCreateClassificationRecords(domainKey ? records.filter(record => {
        let attrs = record.attributes_json || {};
        if (typeof attrs === "string") { try { attrs = JSON.parse(attrs); } catch { attrs = {}; } }
        return attrs.domainKey === domainKey;
      }) : records);
    } finally { setCreateClassificationLoading(false); }
  }

  async function changeCreateClassificationType(type) {
    setCreateClassificationType(type);
    try { await loadCreateClassificationRecords(type); }
    catch (requestError) { setError(requestError.message || "Unable to load classification records."); }
  }

  async function saveTask(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const body = {
        title: form.title.trim(),
        description: form.description.trim(),
        categoryId: Number(form.categoryId),
        parentTaskId: form.parentTaskId ? Number(form.parentTaskId) : null,
        status: form.status,
        priority: form.priority,
        dueAt: form.dueAt || null,
      };
      const result = await apiRequest(
        editingTaskId
          ? `/task-collections/${collectionId}/tasks/${editingTaskId}`
          : `/task-collections/${collectionId}/tasks`,
        { method: editingTaskId ? "PATCH" : "POST", body },
      );
      if (!result?.success) throw new Error(result?.message || "Unable to save task.");
      let classificationNotice = "";
      if (!editingTaskId && createClassificationId) {
        const taskId = result.data?.id;
        if (taskId) {
          try {
            const linkResult = await apiRequest(`/task-collections/${collectionId}/tasks/${taskId}/classifications`, {
              method: "POST",
              body: { classificationType: createClassificationType, classificationId: Number(createClassificationId), relationshipType: createClassificationRelationship },
            });
            if (!linkResult?.success) throw new Error(linkResult?.message || "Unable to link classification.");
            classificationNotice = " Classification linked.";
          } catch (linkError) {
            classificationNotice = " Task saved, but classification link failed. You can add it from Manage Classifications.";
          }
        } else {
          classificationNotice = " Task saved, but its ID was not returned; add classification from Manage Classifications.";
        }
      }
      setShowForm(false);
      setForm(EMPTY_FORM);
      setEditingTaskId(null);
      setCreateClassificationId("");
      setNotice((editingTaskId ? "Task updated successfully." : "Task created successfully.") + classificationNotice);
      await loadTasks(pagination.page || 1);
    } catch (requestError) {
      setError(requestError.message || "Unable to save task.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(task, status) {
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${task.id}`, { method: "PATCH", body: { status } });
      if (!result?.success) throw new Error(result?.message || "Unable to update task status.");
      let timerWarning = "";
      const eventType = status === "IN_PROGRESS" ? (task.status === "BLOCKED" ? "RESUMED" : "STARTED") : status === "BLOCKED" ? "PAUSED" : status === "DONE" ? "COMPLETED" : null;
      if (eventType) {
        try {
          const activity = await apiRequest(`/task-collections/${collectionId}/tasks/${task.id}/activity`, { method: "POST", body: { eventType, note: "Automatically recorded from task status change." } });
          if (!activity?.success) timerWarning = " Work timer event could not be recorded.";
        } catch { timerWarning = " Work timer event could not be recorded."; }
      }
      setNotice(`Task status updated.${timerWarning}`);
      await loadTasks(pagination.page || 1);
      if (timelineTask?.id === task.id) await openTaskTimeline({ ...task, status });
    } catch (requestError) {
      setError(requestError.message || "Unable to update task status.");
    }
  }

  async function archiveTask(task) {
    if (!globalThis.confirm?.(`Archive "${task.title}"? You can retain the record; it will not be permanently deleted.`)) return;
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/tasks/${task.id}`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to archive task.");
      setNotice("Task archived. It was not permanently deleted.");
      await loadTasks(pagination.page || 1);
    } catch (requestError) {
      setError(requestError.message || "Unable to archive task.");
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title="Task Management"
        description={collection?.name ? `Manage tasks in ${collection.name}.` : "Create, plan and track tasks in this collection."}
        actions={<div className="flex flex-wrap gap-2">
          <Link to={`/admin/human-activity/collections/${collectionId}`} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted">Categories</Link>
          <button type="button" onClick={startCreate} disabled={categories.length === 0} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">+ New Task</button>
        </div>}
      />

      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-foreground">Execution Control Center</h2><p className="text-sm text-muted-foreground">Manage task execution states using the existing queue.</p></div>
          <button type="button" onClick={loadExecutionQueue} disabled={queueLoading} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">{queueLoading ? "Refreshing..." : "Refresh Queue"}</button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[[ "QUEUED", "Queued" ], [ "RUNNING", "Running" ], [ "PAUSED", "Paused" ], [ "BLOCKED", "Blocked" ], [ "FAILED", "Failed" ], [ "COMPLETED", "Completed" ], [ "CANCELLED", "Cancelled" ]].map(([key,label]) => <button key={key} type="button" onClick={() => setQueueFilter(key)} className={`rounded-xl border px-3 py-2 text-left ${queueFilter === key ? "border-primary bg-primary/10" : "border-border"}`}><span className="block text-lg font-semibold tabular-nums">{queueCounts[key] || 0}</span><span className="text-xs text-muted-foreground">{label}</span></button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="execution-queue-filter">Show</label>
          <select id="execution-queue-filter" className={fieldClass + " max-w-xs"} value={queueFilter} onChange={event => setQueueFilter(event.target.value)}>
            <option value="ALL">All queue tasks</option><option value="QUEUED">Queued</option><option value="RUNNING">Running</option><option value="PAUSED">Paused</option><option value="BLOCKED">Blocked</option><option value="FAILED">Failed</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option>
          </select>
        </div>
        {queueError && <p role="alert" className="text-sm text-destructive">{queueError}</p>}
        {queueLoading ? <p className="text-sm text-muted-foreground">Loading execution queue...</p> : queueItems.length === 0 ? <p className="text-sm text-muted-foreground">No tasks in this queue filter.</p> : <div className="space-y-2">
          {queueItems.map(task => <article key={task.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3">
            <div className="min-w-0"><p className="truncate text-sm font-semibold">{task.title}</p><p className="text-xs text-muted-foreground">Task #{task.id} · {task.priority || "NORMAL"} · {task.queue_status}</p></div>
            <div className="flex flex-wrap gap-2">
              {task.queue_status === "QUEUED" && <button type="button" disabled={queueActionTaskId !== null} onClick={() => runQueueAction(task,"START")} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">Start</button>}
              {task.queue_status === "RUNNING" && <button type="button" disabled={queueExecutionTaskId !== null || queueActionTaskId !== null} onClick={() => executeQueueTask(task)} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{queueExecutionTaskId === task.id ? "Starting AI..." : "Execute AI"}</button>}
              <button type="button" onClick={() => openTaskTimeline(task)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">View details</button>
              {task.queue_status === "RUNNING" && <><button type="button" disabled={queueActionTaskId !== null} onClick={() => runQueueAction(task,"PAUSE")} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">Pause</button><button type="button" disabled={queueActionTaskId !== null} onClick={() => runQueueAction(task,"COMPLETE")} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">Accept Result & Complete</button></>}
              {task.queue_status === "PAUSED" && <button type="button" disabled={queueActionTaskId !== null} onClick={() => runQueueAction(task,"RESUME")} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">Resume</button>}
              {task.queue_status === "FAILED" && task.latest_execution_id && <button type="button" disabled={queueActionTaskId !== null} onClick={async () => { setQueueActionTaskId(task.id); try { const retry = await apiRequest("/task-collections/execution-history/" + task.latest_execution_id + "/retry", { method: "POST" }); if (!retry?.success) throw new Error(retry?.message || "Unable to retry failed execution."); setNotice("Retry started for " + task.title + "."); await loadExecutionQueue(); } catch (retryError) { setQueueError(retryError.message || "Unable to retry execution."); } finally { setQueueActionTaskId(null); } }} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">Retry AI</button>}
            </div>
          </article>)}
        </div>}
      </section>

      {contextTask && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Task Context & Schedule</h2><p className="text-sm text-muted-foreground">{contextTask.title}</p></div><button type="button" onClick={() => setContextTask(null)} className="text-sm text-muted-foreground">Close</button></div>
          <form onSubmit={saveTaskContext} className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">Purpose<textarea className={fieldClass} rows={2} value={contextForm.purpose} onChange={e=>setContextForm(v=>({...v,purpose:e.target.value}))}/></label>
            <label className="space-y-1 text-sm">Method<textarea className={fieldClass} rows={2} value={contextForm.method} onChange={e=>setContextForm(v=>({...v,method:e.target.value}))}/></label>
            <label className="space-y-1 text-sm">Planned start<input className={fieldClass} type="datetime-local" value={contextForm.plannedStartAt} onChange={e=>setContextForm(v=>({...v,plannedStartAt:e.target.value}))}/></label>
            <label className="space-y-1 text-sm">Planned end<input className={fieldClass} type="datetime-local" value={contextForm.plannedEndAt} onChange={e=>setContextForm(v=>({...v,plannedEndAt:e.target.value}))}/></label>
            <label className="space-y-1 text-sm">Timezone<input className={fieldClass} value={contextForm.timezone} onChange={e=>setContextForm(v=>({...v,timezone:e.target.value}))}/></label>
            <label className="space-y-1 text-sm">Estimated duration (minutes)<input className={fieldClass} type="number" min="1" max="10080" value={contextForm.estimatedDurationMinutes} onChange={e=>setContextForm(v=>({...v,estimatedDurationMinutes:e.target.value}))}/></label>
            <label className="space-y-1 text-sm">Location type<select className={fieldClass} value={contextForm.locationType} onChange={e=>setContextForm(v=>({...v,locationType:e.target.value}))}>{["HOME","OFFICE","ONSITE","REMOTE","OUTDOOR","OTHER"].map(v=><option key={v}>{v}</option>)}</select></label>
            <label className="space-y-1 text-sm">Location name<input className={fieldClass} value={contextForm.locationName} onChange={e=>setContextForm(v=>({...v,locationName:e.target.value}))}/></label>
            <label className="space-y-1 text-sm md:col-span-2">Location address<input className={fieldClass} value={contextForm.locationAddress} onChange={e=>setContextForm(v=>({...v,locationAddress:e.target.value}))}/></label>
            <label className="space-y-1 text-sm">Recurrence<select className={fieldClass} value={contextForm.recurrence} onChange={e=>setContextForm(v=>({...v,recurrence:e.target.value}))}>{["NONE","DAILY","WEEKLY","MONTHLY","YEARLY","CUSTOM"].map(v=><option key={v}>{v}</option>)}</select></label>
            {contextForm.recurrence==="CUSTOM" && <label className="space-y-1 text-sm">Custom recurrence<input className={fieldClass} value={contextForm.customRecurrence} onChange={e=>setContextForm(v=>({...v,customRecurrence:e.target.value}))}/></label>}
            <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-2"><button type="button" onClick={removeTaskContext} disabled={contextBusy} className="rounded-xl border border-destructive/30 px-4 py-2 text-sm text-destructive disabled:opacity-50">Remove Context</button><button type="submit" disabled={contextBusy} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{contextBusy?"Saving…":"Save Context"}</button></div>
          </form>
        </section>
      )}

      {activityTask && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Task Activity History</h2><p className="text-sm text-muted-foreground">{activityTask.title}</p></div><button type="button" onClick={() => setActivityTask(null)} className="text-sm text-muted-foreground">Close</button></div>
          <form onSubmit={addTaskActivity} className="grid gap-3 md:grid-cols-[200px_1fr_1fr_auto]">
            <label className="space-y-1 text-sm">Event<select className={fieldClass} value={activityForm.eventType} onChange={e=>setActivityForm(v=>({...v,eventType:e.target.value}))}>{["STARTED","PAUSED","RESUMED","COMPLETED","NOTE","LOCATION_CHANGED"].map(v=><option key={v} value={v}>{v.replaceAll("_"," ")}</option>)}</select></label>
            <label className="space-y-1 text-sm">Note<input className={fieldClass} value={activityForm.note} onChange={e=>setActivityForm(v=>({...v,note:e.target.value}))} placeholder="What happened?"/></label>
            <label className="space-y-1 text-sm">Location<input className={fieldClass} value={activityForm.locationName} onChange={e=>setActivityForm(v=>({...v,locationName:e.target.value}))} placeholder="Optional location"/></label>
            <div className="flex items-end"><button type="submit" disabled={activityBusy} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{activityBusy?"Saving…":"Record"}</button></div>
          </form>
          <div className="space-y-2"><h3 className="text-sm font-semibold">History ({activityLogs.length})</h3>
            {activityLogs.length===0?<p className="text-sm text-muted-foreground">No activity recorded yet.</p>:activityLogs.map(log=><div key={log.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border px-3 py-2"><div><p className="text-sm font-semibold">{String(log.event_type||"").replaceAll("_"," ")}</p>{log.note&&<p className="text-sm text-muted-foreground">{log.note}</p>}{log.location_name&&<p className="text-xs text-muted-foreground">Location: {log.location_name}</p>}</div><time className="text-xs text-muted-foreground">{log.occurred_at?new Date(log.occurred_at).toLocaleString():""}</time></div>)}
          </div>
        </section>
      )}

      {dependencyTask && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Task Dependencies</h2><p className="text-sm text-muted-foreground">{dependencyTask.title}</p></div><button type="button" onClick={() => setDependencyTask(null)} className="text-sm text-muted-foreground">Close</button></div>
          <form onSubmit={saveTaskDependency} className="grid gap-3 md:grid-cols-[1fr_200px_auto]">
            <label className="space-y-1 text-sm">This task depends on
              <select className={fieldClass} value={dependencyForm.dependsOnTaskId} onChange={e=>setDependencyForm(v=>({...v,dependsOnTaskId:e.target.value}))} required>
                <option value="">Select another task</option>
                {tasks.filter(item=>Number(item.id)!==Number(dependencyTask.id)).map(item=><option key={item.id} value={item.id}>{item.title} · {item.status}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">Relationship
              <select className={fieldClass} value={dependencyForm.dependencyType} onChange={e=>setDependencyForm(v=>({...v,dependencyType:e.target.value}))}>
                <option value="BLOCKS">Blocks / prerequisite</option><option value="RELATES_TO">Related to</option><option value="DUPLICATES">Duplicates</option>
              </select>
            </label>
            <div className="flex items-end"><button type="submit" disabled={dependencyBusy || !dependencyForm.dependsOnTaskId} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{dependencyBusy?"Saving…":"Add dependency"}</button></div>
          </form>
          <p className="text-xs text-muted-foreground">BLOCKS means the selected task is a prerequisite for this task. The system prevents self-links and circular BLOCKS relationships. Dependency status is informational; it does not automatically change task status.</p>
          <div className="space-y-2"><h3 className="text-sm font-semibold">Dependencies ({dependencies.length})</h3>
            {dependencyBusy && dependencies.length===0 ? <p className="text-sm text-muted-foreground">Loading dependencies…</p> : dependencies.length===0 ? <p className="text-sm text-muted-foreground">No dependencies linked yet.</p> : dependencies.map(dependency=>{
              const prerequisite=tasks.find(item=>Number(item.id)===Number(dependency.depends_on_task_id));
              const waiting=dependency.dependency_type==="BLOCKS" && prerequisite && prerequisite.status!=="DONE";
              return <div key={dependency.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2">
                <div><p className="text-sm font-medium">{prerequisite?.title || `Task #${dependency.depends_on_task_id}`}</p><p className="text-xs text-muted-foreground">{dependency.dependency_type.replaceAll("_"," ")}{prerequisite? ` · ${prerequisite.status}` : ""}</p>{waiting&&<p className="text-xs text-amber-600">Prerequisite not completed</p>}</div>
                <button type="button" disabled={dependencyBusy} onClick={()=>removeTaskDependency(dependency)} className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs text-destructive disabled:opacity-50">Remove</button>
              </div>;
            })}
          </div>
        </section>
      )}

      {hierarchyTask && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Parent–Child Progress</h2><p className="text-sm text-muted-foreground">{hierarchyTask.title}</p></div><button type="button" onClick={() => setHierarchyTask(null)} className="text-sm text-muted-foreground">Close</button></div>
          {hierarchyBusy ? <p className="text-sm text-muted-foreground">Loading subtasks…</p> : hierarchyData && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm"><span className="font-medium">{hierarchyData.progress.completed} / {hierarchyData.progress.total} subtasks completed</span><span className="font-semibold">{hierarchyData.progress.percentage ?? 0}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width: `${hierarchyData.progress.percentage ?? 0}%`}} /></div>
                <p className="text-xs text-muted-foreground">Cancelled subtasks are excluded. Parent status is not changed automatically.</p>
              </div>
              {!hierarchyData.children.length ? <p className="text-sm text-muted-foreground">No subtasks linked to this task yet.</p> : <div className="space-y-2">{hierarchyData.children.map(child => <div key={child.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"><div><p className="text-sm font-medium">{child.title}</p><p className="text-xs text-muted-foreground">{child.priority} · {child.status}</p></div><span className="text-xs text-muted-foreground">{child.status === "DONE" ? "Completed" : child.status === "CANCELLED" ? "Cancelled" : "Remaining"}</span></div>)}</div>}
            </>
          )}
        </section>
      )}

      {timelineTask && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Task Progress Timeline</h2><p className="text-sm text-muted-foreground">{timelineTask.title}</p></div><button type="button" onClick={() => setTimelineTask(null)} className="text-sm text-muted-foreground">Close</button></div>
          {timelineBusy ? <p className="text-sm text-muted-foreground">Loading timeline…</p> : timelineData && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Current status</p><p className="mt-1 font-semibold">{timelineData.task?.status || "—"}</p></div>
                <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Actual work duration</p><p className="mt-1 font-semibold">{Math.floor((timelineData.duration?.totalSeconds||0)/3600)}h {Math.floor(((timelineData.duration?.totalSeconds||0)%3600)/60)}m</p></div>
                <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Timer</p><p className="mt-1 font-semibold">{timelineData.duration?.isRunning ? "Running" : "Paused / stopped"}</p></div>
              </div>
              <p className="text-xs text-muted-foreground">Actual duration is calculated from STARTED / RESUMED through PAUSED / COMPLETED events. Planned duration remains in Context / Schedule.</p>
              <section className="space-y-3 rounded-xl border border-border p-4">
                <div><h3 className="text-sm font-semibold">Task Execution Readiness</h3><p className="text-xs text-muted-foreground">Dependencies and resource configuration are checked separately before execution.</p></div>
                {executionPanelErrors.filter(item => item.startsWith("Task readiness:")).map(item => <p key={item} className="text-xs text-destructive">{item}</p>)}
                {!taskReadiness ? <p className="text-sm text-muted-foreground">Readiness information is unavailable.</p> : <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Dependency status</p><p className="mt-1 text-sm font-semibold">{taskReadiness.eligible ? "Ready" : "Blocked / Review"}</p><p className="text-xs text-muted-foreground">{taskReadiness.prerequisiteCount || 0} prerequisite(s)</p></div>
                  <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Unfinished blockers</p><p className="mt-1 text-sm font-semibold">{taskReadiness.blockers?.length || 0}</p>{(taskReadiness.blockers || []).map(item => <p key={item.dependencyId} className="mt-1 text-xs text-destructive">{item.title} · {item.status}</p>)}</div>
                  <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Task status</p><p className="mt-1 text-sm font-semibold">{taskReadiness.taskStatus || timelineData.task?.status || "—"}</p><p className="text-xs text-muted-foreground">{taskReadiness.taskStatusReason || (taskReadiness.eligible ? "Eligible for AI execution" : "Resolve blockers before execution")}</p></div>
                </div>}
                <p className="text-xs text-muted-foreground">Resource readiness is shown in the Assigned Resource Execution Readiness section below. Dependency eligibility does not guarantee that every resource is configured.</p>
              </section>
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">AI Execution History ({executionHistoryPagination.totalRecords})</h3>
                {executionPanelErrors.filter(item => item.startsWith("Execution history:") || item.startsWith("Retry:")).map(item => <p key={item} className="text-xs text-destructive">{item}</p>)}
                {executionHistory.length === 0 ? <p className="text-sm text-muted-foreground">No AI execution history recorded for this task.</p> : executionHistory.map(run => (
                  <article key={run.id} className="space-y-2 rounded-xl border border-border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div><p className="text-sm font-semibold">Execution #{run.id} · {run.status}</p><p className="text-xs text-muted-foreground">{run.prompt_name_snapshot || "System Default Execution Prompt"} · {run.execution_mode || "EXECUTE"}</p></div>
                      <p className="text-xs text-muted-foreground">{run.created_at ? new Date(run.created_at).toLocaleString() : "—"}</p>
                    </div>
                    {(run.provider || run.model) && <p className="text-xs text-muted-foreground">Provider: {run.provider || "—"} · Model: {run.model || "—"}</p>}
                    <details className="text-sm">
                      <summary className="cursor-pointer font-medium">Execution diagnostics · Input / Prompt / Usage / Timing</summary>
                      <div className="mt-2 space-y-2 rounded-lg bg-muted/50 p-3 text-xs">
                        <p>Started: {run.started_at ? new Date(run.started_at).toLocaleString() : "—"} · Completed: {run.completed_at ? new Date(run.completed_at).toLocaleString() : "—"}</p>
                        <p>Duration: {run.started_at && run.completed_at ? `${Math.max(0, new Date(run.completed_at).getTime() - new Date(run.started_at).getTime()) / 1000} seconds` : run.status === "RUNNING" && run.started_at ? "Still running" : "Unavailable"}</p>
                        {run.input_snapshot?.retryOfExecutionId && <p>Retry of execution #{run.input_snapshot.retryOfExecutionId}</p>}
                        <div><p className="font-semibold">Input snapshot</p><pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(run.input_snapshot || {}, null, 2)}</pre></div>
                        <div><p className="font-semibold">Full prompt snapshot</p><pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words">{run.prompt_snapshot || "No prompt snapshot recorded."}</pre></div>
                        <div><p className="font-semibold">Usage / token details</p><pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(run.usage || {}, null, 2)}</pre></div>
                      </div>
                    </details>
                    {run.input_snapshot?.resourceExecutionSummary && <p className="text-xs">Resources: {run.input_snapshot.resourceExecutionSummary.succeeded || 0} succeeded · {run.input_snapshot.resourceExecutionSummary.failed || 0} failed · {run.input_snapshot.resourceExecutionSummary.rejected || 0} rejected · {run.input_snapshot.resourceExecutionSummary.skipped || 0} skipped</p>}
                    {run.result_text && <details className="text-sm"><summary className="cursor-pointer font-medium">Execution result</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-xs">{run.result_text}</pre></details>}
                    {run.error_message && <p className="text-xs text-destructive">{run.error_message}</p>}
                    {run.input_snapshot?.retryOfExecutionId && <p className="text-xs text-muted-foreground">Retry chain: previous execution #{run.input_snapshot.retryOfExecutionId}</p>}
                    {executionHistory.some(candidate => String(candidate.input_snapshot?.retryOfExecutionId || "") === String(run.id)) && <p className="text-xs text-muted-foreground">Retried by execution #{executionHistory.find(candidate => String(candidate.input_snapshot?.retryOfExecutionId || "") === String(run.id))?.id}</p>}
                    {String(run.status || "").toUpperCase() === "FAILED" && !timelineTask?.archived_at && <button type="button" className="rounded-md border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-50" disabled={retryingExecutionId !== null} onClick={() => retryTaskExecution(run)}>{retryingExecutionId === run.id ? "Retrying..." : "Retry execution"}</button>}
                    {Array.isArray(run.input_snapshot?.resourceExecutionResults) && run.input_snapshot.resourceExecutionResults.length > 0 && <details className="text-sm"><summary className="cursor-pointer font-medium">Resource operation results ({run.input_snapshot.resourceExecutionResults.length})</summary><div className="mt-2 space-y-2">{run.input_snapshot.resourceExecutionResults.map((item,index) => <div key={item.assignmentId || index} className="rounded-lg border border-border p-2 text-xs"><p className="font-semibold">{item.resourceType || "Resource"} · {item.operation || "Operation"} · {item.status || "UNKNOWN"}</p>{item.code && <p className="text-muted-foreground">{item.code}</p>}{item.result && <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap">{JSON.stringify(item.result,null,2)}</pre>}</div>)}</div></details>}
                  </article>
                ))}
                {executionHistoryPagination.page < executionHistoryPagination.totalPages && <button type="button" onClick={loadMoreExecutionHistory} disabled={executionHistoryLoadingMore} className="rounded-lg border border-border px-3 py-2 text-xs font-medium disabled:opacity-50">{executionHistoryLoadingMore ? "Loading older executions..." : "Load older executions"}</button>}
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Assigned Resource Execution Readiness</h3>
                {executionPanelErrors.filter(item => item.startsWith("Resource plan:")).map(item => <p key={item} className="text-xs text-destructive">{item}</p>)}
                {!resourceExecutionPlan ? <p className="text-sm text-muted-foreground">Resource execution plan is not available for this task.</p> : (
                  <>
                    <p className="text-xs text-muted-foreground">{resourceExecutionPlan.summary?.ready || 0} ready for execution · {resourceExecutionPlan.summary?.total || 0} assigned resources</p>
                    {!resourceExecutionPlan.resources?.length ? <p className="text-sm text-muted-foreground">No resources assigned to this task.</p> : resourceExecutionPlan.resources.map((resource,index) => <div key={resource.assignmentId || index} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"><div><p className="text-sm font-medium">{resource.displayName || resource.resourceKey || resource.resourceType || "Resource"}</p><p className="text-xs text-muted-foreground">{resource.resourceType} · {resource.operation || "No operation configured"}</p></div><span className="text-xs font-semibold">{resource.state || (resource.executionAllowed ? "READY" : "NOT READY")}</span></div>)}
                  </>
                )}
              </div>
              <div className="space-y-2"><h3 className="text-sm font-semibold">Complete Activity Feed ({timelineData.events?.length || 0})</h3>
                {!timelineData.events?.length ? <p className="text-sm text-muted-foreground">No timeline events yet.</p> : timelineData.events.map(item=><div key={item.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border px-3 py-2"><div><p className="text-sm font-semibold">{String(item.eventType||"").replaceAll("_"," ")} <span className="text-xs font-normal text-muted-foreground">{item.kind}</span></p>{item.previousStatus&&<p className="text-xs text-muted-foreground">From {item.previousStatus}</p>}{item.note&&<p className="text-sm text-muted-foreground">{item.note}</p>}{item.locationName&&<p className="text-xs text-muted-foreground">Location: {item.locationName}</p>}{item.kind==="AI_EXECUTION"&&<><p className="text-xs text-muted-foreground">Execution #{item.executionId} · {item.provider||"Provider unavailable"} · {item.model||"Model unavailable"}</p>{item.retryOfExecutionId&&<p className="text-xs text-muted-foreground">Retry of execution #{item.retryOfExecutionId}</p>}{(item.resourceSummary?.total||0)>0&&<p className="text-xs text-muted-foreground">Resources: {item.resourceSummary.succeeded} succeeded · {item.resourceSummary.failed} failed · {item.resourceSummary.skipped} skipped</p>}{item.resourceResults?.map((resource,index)=><p key={`${item.id}-resource-${index}`} className="text-xs text-muted-foreground">{resource.resourceType||"Resource"} · {resource.operation||"Operation"} · {resource.status||"UNKNOWN"}{resource.code?` · ${resource.code}`:""}{resource.resultPreview?` · ${resource.resultPreview}`:""}</p>)}{item.resultPreview&&<details className="mt-1 text-xs"><summary className="cursor-pointer font-medium">Result preview</summary><pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap">{item.resultPreview}</pre></details>}{item.errorMessage&&<p className="text-xs text-destructive">{item.errorCode?`${item.errorCode}: `:""}{item.errorMessage}</p>}</>}</div><time className="text-xs text-muted-foreground">{item.occurredAt?new Date(item.occurredAt).toLocaleString():""}</time></div>)}
              </div>
            </>
          )}
        </section>
      )}

      {assignmentTask && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-foreground">Task Assignments</h2>
              <p className="mt-1 text-sm text-muted-foreground">Assign “{assignmentTask.title}” to an active user. The backend validates the user against the Identity directory.</p>
            </div>
            <button type="button" onClick={() => setAssignmentTask(null)} className="text-sm text-muted-foreground hover:text-foreground">Close</button>
          </div>
          <form onSubmit={addAssignment} className="grid gap-3 md:grid-cols-[1fr_200px_auto]">
            <label className="space-y-1.5 text-sm font-medium">Assignee User ID
              <input className={fieldClass} type="number" min="1" step="1" value={assigneeUserId} onChange={event => setAssigneeUserId(event.target.value)} required placeholder="Enter active user ID" />
            </label>
            <label className="space-y-1.5 text-sm font-medium">Assignment role
              <select className={fieldClass} value={assignmentRole} onChange={event => setAssignmentRole(event.target.value)}>
                {["OWNER", "COLLABORATOR", "REVIEWER", "OBSERVER"].map(role => <option key={role} value={role}>{role.toLowerCase()}</option>)}
              </select>
            </label>
            <div className="flex items-end"><button type="submit" disabled={assignmentBusy || !assigneeUserId} className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{assignmentBusy ? "Saving..." : "Assign Task"}</button></div>
          </form>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Assigned users ({assignments.length})</h3>
            {assignments.length === 0 ? <p className="text-sm text-muted-foreground">No users assigned yet.</p> : assignments.map(assignment => (
              <div key={assignment.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2">
                <div className="text-sm"><span className="font-medium">User #{assignment.assignee_user_id}</span><span className="ml-2 text-xs text-muted-foreground">{assignment.assignment_role} · {assignment.status}</span></div>
                <button type="button" disabled={assignmentBusy} onClick={() => removeAssignment(assignment)} className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs text-destructive disabled:opacity-50">Remove</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {classificationTask && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-foreground">Task Classification Links</h2>
              <p className="mt-1 text-sm text-muted-foreground">Connect “{classificationTask.title}” with Management records in the {collection?.domain_key || "selected"} domain. Only records from this collection domain are shown.</p>
            </div>
            <button type="button" onClick={() => { setClassificationTask(null); setClassificationSuggestions([]); }} className="text-sm text-muted-foreground hover:text-foreground">Close</button>
          </div>
          <form onSubmit={addClassificationLink} className="grid gap-3 md:grid-cols-[180px_1fr_170px_auto]">
            <label className="space-y-1.5 text-sm font-medium">Management
              <select className={fieldClass} value={classificationType} onChange={event => changeClassificationType(event.target.value)}>
                {CLASSIFICATION_TYPES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium">Record
              <select className={fieldClass} value={classificationRecordId} onChange={event => setClassificationRecordId(event.target.value)} required>
                <option value="">Select a record</option>
                {classificationRecords.map(record => <option key={record.id} value={record.id}>{record.name}</option>)}
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium">Relationship
              <select className={fieldClass} value={classificationRelationship} onChange={event => setClassificationRelationship(event.target.value)}>
                {["RELATED_TO", "REQUIRES", "ENABLES", "APPLIES_TO", "SUPPORTS", "DELIVERS", "USES", "PERFORMED_BY"].map(value => <option key={value} value={value}>{value.replaceAll("_", " ").toLowerCase()}</option>)}
              </select>
            </label>
            <div className="flex items-end"><button type="submit" disabled={classificationBusy || !classificationRecordId} className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{classificationBusy ? "Saving..." : "Link Record"}</button></div>
          </form>
          {classificationBusy && <p className="text-xs text-muted-foreground">Loading or saving classification links…</p>}
          <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/[0.025] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Suggested records ({classificationSuggestions.length})</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">Keyword and domain matches from active, visible Admin records. Review each suggestion before linking.</p>
              </div>
              <span className="rounded-full bg-muted px-2 py-1 text-[10px] font-medium text-muted-foreground">No automatic links</span>
            </div>
            {classificationSuggestions.length === 0 ? <p className="text-xs text-muted-foreground">No matching unlinked records found for this task.</p> : classificationSuggestions.map(suggestion => (
              <div key={`${suggestion.classificationType}:${suggestion.classificationId}`} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{suggestion.name}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{CLASSIFICATION_TYPES.find(([key]) => key === suggestion.classificationType)?.[1] || suggestion.classificationType} · {suggestion.matchStrength === "HIGH" ? "Strong keyword match" : "Possible keyword match"}</p>
                  {suggestion.matchedTerms?.length > 0 && <p className="mt-1 text-[10px] text-muted-foreground">Matched: {suggestion.matchedTerms.join(", ")}</p>}
                  {suggestion.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{suggestion.description}</p>}
                </div>
                <button type="button" disabled={classificationBusy} onClick={() => acceptClassificationSuggestion(suggestion)} className="rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary disabled:opacity-50">Review & link</button>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Linked records ({classificationLinks.length})</h3>
            {classificationLinks.length === 0 ? <p className="text-sm text-muted-foreground">No Classification Management records linked yet.</p> : classificationLinks.map(link => (
              <div key={link.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2">
                <div className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{CLASSIFICATION_TYPES.find(([key]) => key === link.classification_type)?.[1] || link.classification_type}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{link.classification_name || classificationLabels[link.classification_type]?.[String(link.classification_id)] || `Record #${link.classification_id}`}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select aria-label="Classification relationship" className={fieldClass + " min-w-36 py-1.5"} value={classificationRelationshipDrafts[String(link.id)] || link.relationship_type} onChange={event => setClassificationRelationshipDrafts(current => ({ ...current, [String(link.id)]: event.target.value }))} disabled={classificationBusy}>
                    {["RELATED_TO", "REQUIRES", "ENABLES", "APPLIES_TO", "SUPPORTS", "DELIVERS", "USES", "PERFORMED_BY"].map(value => <option key={value} value={value}>{value.replaceAll("_", " ").toLowerCase()}</option>)}
                  </select>
                  <button type="button" disabled={classificationBusy || (classificationRelationshipDrafts[String(link.id)] || link.relationship_type) === link.relationship_type} onClick={() => updateClassificationRelationship(link)} className="rounded-lg border border-primary/30 px-3 py-1.5 text-xs text-primary disabled:opacity-50">Save</button>
                  <button type="button" disabled={classificationBusy} onClick={() => archiveClassificationLink(link)} className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs text-destructive disabled:opacity-50">Unlink</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {showForm && (
        <form onSubmit={saveTask} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold text-foreground">{editingTaskId ? "Edit Task" : "Create Task"}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-sm text-muted-foreground hover:text-foreground">Close</button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-foreground md:col-span-2">Task title
              <input className={fieldClass} value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} maxLength={200} required placeholder="What needs to be done?" />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-foreground md:col-span-2">Description
              <textarea className={fieldClass} value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} rows={3} maxLength={10000} placeholder="Add details, notes or expected outcome." />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-foreground">Category
              <select className={fieldClass} value={form.categoryId} onChange={e => setForm(v => ({ ...v, categoryId: e.target.value }))} required>
                <option value="">Select category</option>
                {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-foreground">Parent task (optional)
              <select className={fieldClass} value={form.parentTaskId} onChange={e => setForm(v => ({ ...v, parentTaskId: e.target.value }))}>
                <option value="">No parent — top-level task</option>
                {tasks.filter(task => Number(task.id) !== Number(editingTaskId) && !task.parent_task_id).map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
              </select>
              <span className="block text-xs font-normal text-muted-foreground">Choose a top-level task to create a subtask. Parent must belong to this collection.</span>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-foreground">Status
              <select className={fieldClass} value={form.status} onChange={e => setForm(v => ({ ...v, status: e.target.value }))}>
                {STATUSES.filter(([value]) => value !== "ALL").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-foreground">Priority
              <select className={fieldClass} value={form.priority} onChange={e => setForm(v => ({ ...v, priority: e.target.value }))}>
                {PRIORITIES.filter(([value]) => value !== "ALL").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-foreground">Due date
              <input className={fieldClass} type="date" value={form.dueAt} onChange={e => setForm(v => ({ ...v, dueAt: e.target.value }))} />
            </label>
          </div>
          {!editingTaskId && <section className="space-y-3 rounded-xl border border-border p-4">
            <div><h3 className="text-sm font-semibold">Optional Classification</h3><p className="text-xs font-normal text-muted-foreground">Select an active record to link it when this task is created. You can skip this and link classifications later.</p></div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="space-y-1.5 text-sm font-medium text-foreground">Classification Type
                <select className={fieldClass} value={createClassificationType} onChange={e => changeCreateClassificationType(e.target.value)}>
                  {CLASSIFICATION_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium text-foreground md:col-span-2">Classification Record
                <select className={fieldClass} value={createClassificationId} onChange={e => setCreateClassificationId(e.target.value)} disabled={createClassificationLoading}>
                  <option value="">{createClassificationLoading ? "Loading records…" : "Skip classification"}</option>
                  {createClassificationRecords.map(record => <option key={record.id} value={record.id}>{record.name}</option>)}
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium text-foreground">Relationship
                <select className={fieldClass} value={createClassificationRelationship} onChange={e => setCreateClassificationRelationship(e.target.value)}>
                  {["RELATED_TO","REQUIRES","ENABLES","APPLIES_TO","SUPPORTS","DELIVERS","USES","PERFORMED_BY"].map(value => <option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}
                </select>
              </label>
            </div>
          </section>}
          {categories.length === 0 && <p className="text-sm text-amber-600">Create at least one category before adding tasks.</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold">Cancel</button>
            <button type="submit" disabled={saving || !form.categoryId} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : editingTaskId ? "Save Changes" : "Create Task"}</button>
          </div>
        </form>
      )}

      <section className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-[1fr_170px_170px_190px_150px]">
        <label className="text-sm font-medium text-foreground">Search tasks
          <input className={fieldClass + " mt-1.5"} value={filters.search} onChange={e => setFilters(v => ({ ...v, search: e.target.value }))} placeholder="Search by title or description" />
        </label>
        <label className="text-sm font-medium text-foreground">Status
          <select className={fieldClass + " mt-1.5"} value={filters.status} onChange={e => setFilters(v => ({ ...v, status: e.target.value }))}>{STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </label>
        <label className="text-sm font-medium text-foreground">Priority
          <select className={fieldClass + " mt-1.5"} value={filters.priority} onChange={e => setFilters(v => ({ ...v, priority: e.target.value }))}>{PRIORITIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </label>
        <label className="text-sm font-medium text-foreground">Classification Type
          <select className={fieldClass + " mt-1.5"} value={filters.classificationType} onChange={e => setFilters(v => ({ ...v, classificationType: e.target.value, classificationId: "" }))}>
            <option value="">All classifications</option>
            {CLASSIFICATION_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-foreground">Record ID
          <input className={fieldClass + " mt-1.5"} type="number" min="1" value={filters.classificationId} onChange={e => setFilters(v => ({ ...v, classificationId: e.target.value }))} placeholder="ID" disabled={!filters.classificationType} />
        </label>
      </section>

      {loading ? <div className="rounded-2xl border border-border bg-card p-8"><LoadingProgress label="Loading tasks" estimateSeconds={5} /></div> : tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <h2 className="font-semibold text-foreground">No tasks found</h2>
          <p className="mt-1 text-sm text-muted-foreground">{categories.length ? "Create your first task in this collection." : "Add a category first, then create your first task."}</p>
          {categories.length > 0 && <button type="button" onClick={startCreate} className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">+ Create First Task</button>}
        </div>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-foreground">Tasks</h2>
            <span className="text-xs text-muted-foreground">{pagination.totalRecords ?? tasks.length} total</span>
          </div>
          {tasks.map(task => {
            const category = categories.find(item => Number(item.id) === Number(task.category_id ?? task.categoryId));
            return <article key={task.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-foreground">{task.parent_task_id ? <span className="mr-2 text-xs font-normal text-muted-foreground">SUBTASK</span> : null}{task.title}</h3>
                  {task.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{task.description}</p>}
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">{category?.name || "Category"}</span>
                    <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">{String(task.priority || "NORMAL").toLowerCase()}</span>
                    <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">Due: {displayDate(task.due_at || task.dueAt)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select aria-label={`Status for ${task.title}`} className="rounded-lg border border-border bg-background px-2.5 py-2 text-xs" value={task.status || "TODO"} onChange={e => updateStatus(task, e.target.value)}>
                    {STATUSES.filter(([value]) => value !== "ALL").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <button type="button" onClick={() => openClassificationLinks(task)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">Classifications</button>
                  <button type="button" onClick={() => openTaskContext(task)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">Context / Schedule</button>
                  <button type="button" onClick={() => openTaskActivity(task)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">Activity</button>
                  <button type="button" onClick={() => openTaskTimeline(task)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">Timeline</button>
                  <button type="button" onClick={() => openTaskHierarchy(task)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">Subtasks / Progress</button>
                  <button type="button" onClick={() => openTaskDependencies(task)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">Dependencies</button>
                  <button type="button" onClick={() => openAssignments(task)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">Assignments</button>
                  <button type="button" onClick={() => startEdit(task)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">Edit</button>
                  <button type="button" onClick={() => archiveTask(task)} className="rounded-lg border border-destructive/30 px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/5">Archive</button>
                </div>
              </div>
            </article>;
          })}
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-muted-foreground">Page {pagination.page || 1} of {pagination.totalPages || 1}</span>
            <div className="flex gap-2">
              <button type="button" disabled={(pagination.page || 1) <= 1} onClick={() => loadTasks((pagination.page || 1) - 1)} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40">Previous</button>
              <button type="button" disabled={(pagination.page || 1) >= (pagination.totalPages || 1)} onClick={() => loadTasks((pagination.page || 1) + 1)} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40">Next</button>
            </div>
          </div>
        </section>
      )}
    </AdminPageContainer>
  );
}
