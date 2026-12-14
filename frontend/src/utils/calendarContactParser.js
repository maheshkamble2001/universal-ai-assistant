const MAX_SOURCE_BYTES = 2 * 1024 * 1024;
const MAX_RECORDS = 100;

export function unfoldCalendarContactLines(source) {
  return String(source || "").replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
}

function parseProperties(lines) {
  const properties = [];
  for (const line of lines) {
    if (!line || /^BEGIN:/i.test(line) || /^END:/i.test(line)) continue;
    const separator = line.indexOf(":");
    if (separator < 1) continue;
    const descriptor = line.slice(0, separator).split(";");
    const name = descriptor.shift().split(".").pop().toUpperCase();
    const params = {};
    for (const part of descriptor) {
      const index = part.indexOf("=");
      if (index > 0) params[part.slice(0, index).toUpperCase()] = part.slice(index + 1).replace(/^"|"$/g, "");
    }
    properties.push({ name, params, value: line.slice(separator + 1) });
  }
  return properties;
}

function parseRecords(source, recordName) {
  const lines = unfoldCalendarContactLines(source);
  const records = [];
  let active = null;
  let alarm = null;
  let alarms = [];
  for (const line of lines) {
    if (recordName === "VEVENT" && active && /^BEGIN:VALARM$/i.test(line)) {
      if (alarm) return { error: "Nested VALARM records are not supported." };
      alarm = [];
      continue;
    }
    if (recordName === "VEVENT" && /^END:VALARM$/i.test(line)) {
      if (!alarm) return { error: "Found an unmatched END:VALARM marker." };
      alarms.push(parseProperties(alarm));
      alarm = null;
      continue;
    }
    if (alarm) { alarm.push(line); continue; }
    if (new RegExp("^BEGIN:" + recordName + "$", "i").test(line)) {
      if (active) return { error: "Nested " + recordName + " records are not supported." };
      active = [];
      alarms = [];
      continue;
    }
    if (new RegExp("^END:" + recordName + "$", "i").test(line)) {
      if (!active) return { error: "Found an unmatched END:" + recordName + " marker." };
      if (recordName === "VEVENT" && alarms.length) {
        const event = parseProperties(active);
        event.alarms = alarms;
        records.push(event);
      } else {
        records.push(parseProperties(active));
      }
      active = null;
      alarms = [];
      continue;
    }
    if (active) active.push(line);
  }
  if (alarm) return { error: "The file contains an incomplete VALARM record." };
  if (active) return { error: "The file contains an incomplete " + recordName + " record." };
  return { records };
}

function validateEnvelope(source, rootName, recordName) {
  const text = String(source || "");
  if (new TextEncoder().encode(text).byteLength > MAX_SOURCE_BYTES) {
    return { error: "Calendar/contact preview is limited to 2 MB." };
  }
  const lines = unfoldCalendarContactLines(text);
  const rootStart = lines.filter((line) => new RegExp("^BEGIN:" + rootName + "$", "i").test(line)).length;
  const rootEnd = lines.filter((line) => new RegExp("^END:" + rootName + "$", "i").test(line)).length;
  if (rootStart !== 1 || rootEnd !== 1) {
    return { error: "The file must contain exactly one complete BEGIN:" + rootName + " / END:" + rootName + " block." };
  }
  const starts = lines.filter((line) => new RegExp("^BEGIN:" + recordName + "$", "i").test(line)).length;
  const ends = lines.filter((line) => new RegExp("^END:" + recordName + "$", "i").test(line)).length;
  if (starts !== ends) return { error: "The file contains an incomplete " + recordName + " record." };
  if (starts > MAX_RECORDS) return { error: "The preview supports up to " + MAX_RECORDS + " records per file." };
  return { text, lines };
}

export function parseCalendarSource(source) {
  const checked = validateEnvelope(source, "VCALENDAR", "VEVENT");
  if (checked.error) return checked;
  const parsed = parseRecords(checked.text, "VEVENT");
  if (parsed.error) return parsed;
  if (!parsed.records.length) return { error: "No complete VEVENT records were found." };
  const method = checked.lines.find((line) => /^METHOD:/i.test(line))?.slice(7) || "";
  const calendarName = checked.lines.find((line) => /^X-WR-CALNAME:/i.test(line))?.slice(13) || "";
  return { records: parsed.records, metadata: { method, calendarName } };
}

export function parseContactSource(source) {
  const text = String(source || "");
  if (new TextEncoder().encode(text).byteLength > MAX_SOURCE_BYTES) {
    return { error: "Calendar/contact preview is limited to 2 MB." };
  }
  const lines = unfoldCalendarContactLines(text);
  const starts = lines.filter((line) => /^BEGIN:VCARD$/i.test(line)).length;
  const ends = lines.filter((line) => /^END:VCARD$/i.test(line)).length;
  if (!starts || starts !== ends) return { error: "The file must contain complete BEGIN:VCARD / END:VCARD blocks." };
  if (starts > MAX_RECORDS) return { error: "The preview supports up to " + MAX_RECORDS + " contacts per file." };
  const records = [];
  let active = null;
  for (const line of lines) {
    if (/^BEGIN:VCARD$/i.test(line)) {
      if (active) return { error: "Nested VCARD records are not supported." };
      active = [];
      continue;
    }
    if (/^END:VCARD$/i.test(line)) {
      if (!active) return { error: "Found an unmatched END:VCARD marker." };
      records.push(parseProperties(active));
      active = null;
      continue;
    }
    if (active) active.push(line.replace(/=\\r?\\n/g, ""));
  }
  if (active) return { error: "The file contains an incomplete VCARD record." };
  return { records };
}
