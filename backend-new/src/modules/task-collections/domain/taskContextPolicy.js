const LOCATION_TYPES = new Set(["HOME", "OFFICE", "ONSITE", "REMOTE", "OUTDOOR", "OTHER"]);
const RECURRENCES = new Set(["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY", "CUSTOM"]);

function optionalText(value, max, label) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.trim().length > max) {
    return { error: { valid: false, code: "TASK_CONTEXT_FIELD_INVALID", message: `${label} must be text up to ${max} characters.` } };
  }
  return value.trim();
}

function validDate(value) {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : false;
}

export function validateTaskContext(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { valid: false, code: "TASK_CONTEXT_INVALID", message: "Task context must be an object." };
  }
  const fields = {};
  for (const [key, max, label] of [
    ["purpose", 2000, "Purpose"], ["method", 4000, "Method"],
    ["locationName", 160, "Location name"], ["locationAddress", 500, "Location address"],
    ["timezone", 80, "Timezone"], ["customRecurrence", 160, "Custom recurrence"],
  ]) {
    const value = optionalText(input[key], max, label);
    if (value && value.error) return value.error;
    fields[key] = value;
  }
  const locationType = input.locationType ?? "OTHER";
  if (!LOCATION_TYPES.has(locationType)) return { valid: false, code: "TASK_CONTEXT_LOCATION_INVALID", message: "Location type is invalid." };
  const recurrence = input.recurrence ?? "NONE";
  if (!RECURRENCES.has(recurrence)) return { valid: false, code: "TASK_CONTEXT_RECURRENCE_INVALID", message: "Recurrence is invalid." };

  const plannedStartAt = validDate(input.plannedStartAt);
  const plannedEndAt = validDate(input.plannedEndAt);
  if (plannedStartAt === false || plannedEndAt === false) return { valid: false, code: "TASK_CONTEXT_DATE_INVALID", message: "Planned dates must be valid ISO-compatible dates." };
  if (plannedStartAt && plannedEndAt && new Date(plannedEndAt) < new Date(plannedStartAt)) {
    return { valid: false, code: "TASK_CONTEXT_DATE_ORDER_INVALID", message: "Planned end must be after planned start." };
  }

  let estimatedDurationMinutes = null;
  if (input.estimatedDurationMinutes !== undefined && input.estimatedDurationMinutes !== null && input.estimatedDurationMinutes !== "") {
    estimatedDurationMinutes = Number(input.estimatedDurationMinutes);
    if (!Number.isSafeInteger(estimatedDurationMinutes) || estimatedDurationMinutes < 1 || estimatedDurationMinutes > 10080) {
      return { valid: false, code: "TASK_CONTEXT_DURATION_INVALID", message: "Estimated duration must be between 1 and 10080 minutes." };
    }
  }
  return { valid: true, value: {
    ...fields, locationType, recurrence, plannedStartAt, plannedEndAt, estimatedDurationMinutes,
  } };
}
