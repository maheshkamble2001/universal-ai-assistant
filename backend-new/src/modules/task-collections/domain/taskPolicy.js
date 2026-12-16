const STATUSES = new Set(["TODO", "IN_PROGRESS", "BLOCKED", "DONE", "CANCELLED"]);
const PRIORITIES = new Set(["LOW", "NORMAL", "HIGH", "URGENT"]);
const SOURCES = new Set(["MANUAL", "AI", "IMPORT", "INTEGRATION"]);

export function validateTask(input = {}, { partial = false } = {}) {
  const value = {};
  if (!partial || input.title !== undefined) {
    const title = typeof input.title === "string" ? input.title.trim().replace(/\s+/g, " ") : "";
    if (!title) return { valid: false, code: "TASK_TITLE_REQUIRED", message: "Task title is required." };
    if (title.length > 200) return { valid: false, code: "TASK_TITLE_INVALID", message: "Task title must not exceed 200 characters." };
    value.title = title;
  }
  if (!partial || input.description !== undefined) {
    value.description = typeof input.description === "string" ? input.description.trim().slice(0, 10000) : "";
  }
  if (input.categoryId !== undefined && input.categoryId !== null && input.categoryId !== "") {
    const categoryId = Number(input.categoryId);
    if (!Number.isSafeInteger(categoryId) || categoryId < 1) return { valid: false, code: "TASK_CATEGORY_INVALID", message: "Task category must be a valid positive ID." };
    value.categoryId = categoryId;
  } else if (input.categoryId === null || input.categoryId === "") {
    value.categoryId = null;
  } else if (!partial) {
    value.categoryId = null;
  }
  if (input.domainKey !== undefined) {
    const domainKey = input.domainKey == null || input.domainKey === "" ? null : String(input.domainKey).trim().toLowerCase();
    if (domainKey !== null && !["personal", "professional", "it"].includes(domainKey)) return { valid: false, code: "TASK_DOMAIN_INVALID", message: "Task domain must be personal, professional or it." };
    value.domainKey = domainKey;
  } else if (!partial) value.domainKey = null;
  if (input.parentTaskId !== undefined) {
    if (input.parentTaskId === null || input.parentTaskId === "") value.parentTaskId = null;
    else { const parentTaskId = Number(input.parentTaskId); if (!Number.isSafeInteger(parentTaskId) || parentTaskId < 1) return { valid: false, code: "TASK_PARENT_INVALID", message: "Parent task is invalid." }; value.parentTaskId = parentTaskId; }
  } else if (!partial) value.parentTaskId = null;
  if (input.taskTypeId !== undefined) {
    if (input.taskTypeId === null || input.taskTypeId === "") value.taskTypeId = null;
    else {
      const taskTypeId = Number(input.taskTypeId);
      if (!Number.isSafeInteger(taskTypeId) || taskTypeId < 1) return { valid: false, code: "TASK_TYPE_INVALID", message: "Task type is invalid." };
      value.taskTypeId = taskTypeId;
    }
  } else if (!partial) value.taskTypeId = null;
  if (!partial || input.status !== undefined) {
    const status = input.status ?? "TODO";
    if (!STATUSES.has(status)) return { valid: false, code: "TASK_STATUS_INVALID", message: "Task status is invalid." };
    value.status = status;
  }
  if (!partial || input.priority !== undefined) {
    const priority = input.priority ?? "NORMAL";
    if (!PRIORITIES.has(priority)) return { valid: false, code: "TASK_PRIORITY_INVALID", message: "Task priority is invalid." };
    value.priority = priority;
  }
  if (!partial || input.source !== undefined) {
    const source = input.source ?? "MANUAL";
    if (!SOURCES.has(source)) return { valid: false, code: "TASK_SOURCE_INVALID", message: "Task source is invalid." };
    value.source = source;
  }
  if (!partial || input.dueAt !== undefined) {
    if (input.dueAt === null || input.dueAt === "") value.dueAt = null;
    else if (input.dueAt === undefined) value.dueAt = null;
    else {
      const date = new Date(input.dueAt);
      if (!Number.isFinite(date.getTime())) return { valid: false, code: "TASK_DUE_DATE_INVALID", message: "Task due date must be a valid date." };
      value.dueAt = date.toISOString();
    }
  }
  return { valid: true, value };
}
