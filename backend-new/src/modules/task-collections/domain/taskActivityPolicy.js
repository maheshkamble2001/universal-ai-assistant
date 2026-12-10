const EVENT_TYPES = new Set(["STARTED", "PAUSED", "RESUMED", "COMPLETED", "NOTE", "LOCATION_CHANGED"]);

export function validateTaskActivity(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { valid: false, code: "TASK_ACTIVITY_INVALID", message: "Activity entry must be an object." };
  }
  const eventType = input.eventType;
  if (!EVENT_TYPES.has(eventType)) return { valid: false, code: "TASK_ACTIVITY_EVENT_INVALID", message: "Activity event type is invalid." };
  const note = input.note === undefined || input.note === null ? "" : input.note;
  if (typeof note !== "string" || note.trim().length > 2000) {
    return { valid: false, code: "TASK_ACTIVITY_NOTE_INVALID", message: "Activity note must be text up to 2000 characters." };
  }
  let occurredAt = new Date().toISOString();
  if (input.occurredAt !== undefined) {
    const date = new Date(input.occurredAt);
    if (!Number.isFinite(date.getTime())) return { valid: false, code: "TASK_ACTIVITY_DATE_INVALID", message: "Activity timestamp is invalid." };
    occurredAt = date.toISOString();
  }
  let locationName = null;
  if (input.locationName !== undefined && input.locationName !== null) {
    if (typeof input.locationName !== "string" || input.locationName.trim().length > 160) {
      return { valid: false, code: "TASK_ACTIVITY_LOCATION_INVALID", message: "Activity location must be text up to 160 characters." };
    }
    locationName = input.locationName.trim();
  }
  return { valid: true, value: { eventType, note: note.trim(), occurredAt, locationName } };
}
