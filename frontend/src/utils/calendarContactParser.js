const MAX_SOURCE_BYTES = 2 * 1024 * 1024;
const MAX_RECORDS = 100;

export function unfoldCalendarContactLines(source) {
  return String(source || "").replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
}

function splitOutsideQuotes(value, delimiter) {
  const parts = [];
  let current = "";
  let quoted = false;
  let escaped = false;
  for (const character of String(value || "")) {
    if (character === '"' && !escaped) quoted = !quoted;
    if (character === delimiter && !quoted) {
      parts.push(current);
      current = "";
    } else {
      current += character;
    }
    escaped = character === "\\" && !escaped;
    if (character !== "\\") escaped = false;
  }
  parts.push(current);
  return parts;
}

function findValueSeparator(line) {
  let quoted = false;
  let escaped = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"' && !escaped) quoted = !quoted;
    if (character === ":" && !quoted) return index;
    escaped = character === "\\" && !escaped;
    if (character !== "\\") escaped = false;
  }
  return -1;
}

function parseProperties(lines) {
  const properties = [];
  for (const line of lines) {
    if (!line || /^BEGIN:/i.test(line) || /^END:/i.test(line)) continue;
    const separator = findValueSeparator(line);
    if (separator < 1) continue;
    const descriptor = splitOutsideQuotes(line.slice(0, separator), ";");
    const name = descriptor.shift().split(".").pop().toUpperCase();
    const params = {};
    for (const part of descriptor) {
      const index = part.indexOf("=");
      if (index > 0) {
        const key = part.slice(0, index).toUpperCase();
        const raw = part.slice(index + 1).replace(/^"(.*)"$/s, "$1");
        params[key] = raw;
      } else if (part.trim()) {
        const legacyType = part.trim().toUpperCase();
        params.TYPE = params.TYPE ? params.TYPE + "," + legacyType : legacyType;
      }
    }
    properties.push({ name, params, value: line.slice(separator + 1) });
  }
  return properties;
}

function parseRecords(source, recordName) {
  const lines = unfoldCalendarContactLines(source);
  const records = [];
  let active = null;
  let child = null;
  let alarms = [];
  let locations = [];
  let resources = [];
  let participants = [];

  for (const line of lines) {
    if (!active) {
      if (new RegExp("^BEGIN:" + recordName + "$", "i").test(line)) {
        active = [];
        alarms = [];
        locations = [];
        resources = [];
        participants = [];
      }
      continue;
    }

    const childStart = line.match(/^BEGIN:(VALARM|VLOCATION|VRESOURCE|PARTICIPANT)$/i);
    if (childStart) {
      if (child) return { error: "Nested calendar subcomponents are not supported." };
      child = { type: childStart[1].toUpperCase(), properties: [] };
      continue;
    }

    const childEnd = line.match(/^END:(VALARM|VLOCATION|VRESOURCE|PARTICIPANT)$/i);
    if (childEnd) {
      const type = childEnd[1].toUpperCase();
      if (!child || child.type !== type) return { error: "Found an unmatched " + type + " end marker." };
      const parsed = parseProperties(child.properties);
      if (type === "VALARM") alarms.push(parsed);
      if (type === "VLOCATION") locations.push(parsed);
      if (type === "VRESOURCE") resources.push(parsed);
      if (type === "PARTICIPANT") participants.push(parsed);
      child = null;
      continue;
    }

    if (child) {
      if (/^BEGIN:|^END:/i.test(line)) return { error: "Unsupported nested calendar subcomponent." };
      child.properties.push(line);
      continue;
    }

    if (new RegExp("^END:" + recordName + "$", "i").test(line)) {
      const record = parseProperties(active);
      if (recordName === "VEVENT") {
        record.alarms = alarms;
        record.locations = locations;
        record.resources = resources;
        record.participants = participants;
      }
      records.push(record);
      active = null;
      continue;
    }

    if (/^BEGIN:|^END:/i.test(line)) return { error: "Unsupported nested " + recordName + " component." };
    active.push(line);
  }

  if (child) return { error: "The file contains an incomplete " + child.type + " component." };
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

function parseTopLevelRecords(lines, recordName) {
  const records = [];
  let active = null;
  let alarms = [];
  let alarm = null;
  let depth = 0;
  for (const line of lines) {
    if (new RegExp("^BEGIN:" + recordName + "$", "i").test(line)) {
      if (active) return { error: "Nested " + recordName + " records are not supported." };
      active = [];
      alarms = [];
      alarm = null;
      depth = 1;
      continue;
    }
    if (active && recordName === "VTODO" && /^BEGIN:VALARM$/i.test(line) && depth === 1) {
      alarm = [];
      depth = 2;
      continue;
    }
    if (active && recordName === "VTODO" && /^END:VALARM$/i.test(line)) {
      if (!alarm || depth !== 2) return { error: "Found an unmatched VALARM end marker." };
      alarms.push(parseProperties(alarm));
      alarm = null;
      depth = 1;
      continue;
    }
    if (active && /^BEGIN:/i.test(line)) {
      if (recordName === "VTODO" && depth === 2) return { error: "Nested VTODO alarm components are not supported." };
      depth += 1;
      continue;
    }
    if (active && /^END:/i.test(line)) {
      if (alarm && new RegExp("^END:" + recordName + "$", "i").test(line)) {
        return { error: "The file contains an incomplete VALARM component." };
      }
      depth -= 1;
      if (depth === 0) {
        const record = parseProperties(active);
        if (recordName === "VTODO") record.alarms = alarms;
        records.push(record);
        active = null;
      }
      continue;
    }
    if (active && depth === 1) active.push(line);
    else if (alarm && depth === 2) alarm.push(line);
  }
  if (alarm) return { error: "The file contains an incomplete VALARM component." };
  if (active) return { error: "The file contains an incomplete " + recordName + " record." };
  return { records };
}

function parseDirectCalendarRecords(lines, recordName) {
  const records = [];
  const stack = [];
  let active = null;

  for (const line of lines) {
    const begin = line.match(/^BEGIN:([A-Z0-9-]+)$/i);
    if (begin) {
      const name = begin[1].toUpperCase();
      if (name === recordName && stack.length === 1 && stack[0] === "VCALENDAR") {
        if (active) return { error: "Nested " + recordName + " records are not supported." };
        active = [];
      }
      stack.push(name);
      continue;
    }

    const end = line.match(/^END:([A-Z0-9-]+)$/i);
    if (end) {
      const name = end[1].toUpperCase();
      if (stack[stack.length - 1] !== name) return { error: "Found an unmatched " + name + " end marker." };
      if (active && name === recordName && stack.length === 2 && stack[0] === "VCALENDAR") {
        records.push(parseProperties(active));
        active = null;
      }
      stack.pop();
      continue;
    }

    if (active && stack.length === 2 && stack[0] === "VCALENDAR") active.push(line);
  }

  if (active) return { error: "The file contains an incomplete " + recordName + " record." };
  return { records };
}

function parseAvailabilityRecords(lines) {
  const records = [];
  let active = null;
  let available = null;
  let depth = 0;
  for (const line of lines) {
    if (/^BEGIN:VAVAILABILITY$/i.test(line)) {
      if (active) return { error: "Nested VAVAILABILITY records are not supported." };
      active = { properties: [], available: [] };
      depth = 1;
      continue;
    }
    if (active && /^BEGIN:AVAILABLE$/i.test(line)) {
      if (available || depth !== 1) return { error: "Invalid nested AVAILABLE component." };
      available = [];
      depth = 2;
      continue;
    }
    if (active && /^END:AVAILABLE$/i.test(line)) {
      if (!available) return { error: "Found an unmatched END:AVAILABLE marker." };
      active.available.push(parseProperties(available));
      available = null;
      depth = 1;
      continue;
    }
    if (active && /^END:VAVAILABILITY$/i.test(line)) {
      if (available) return { error: "The file contains an incomplete AVAILABLE component." };
      active.properties = parseProperties(active.properties);
      records.push(active);
      active = null;
      depth = 0;
      continue;
    }
    if (available) available.push(line);
    else if (active && depth === 1 && !/^BEGIN:|^END:/i.test(line)) active.properties.push(line);
  }
  if (available) return { error: "The file contains an incomplete AVAILABLE component." };
  if (active) return { error: "The file contains an incomplete VAVAILABILITY record." };
  return { records };
}

function parseTimeZoneRecords(lines) {
  const records = [];
  let active = null;
  let child = null;
  let depth = 0;
  for (const line of lines) {
    if (/^BEGIN:VTIMEZONE$/i.test(line)) {
      if (active) return { error: "Nested VTIMEZONE records are not supported." };
      active = [];
      depth = 1;
      continue;
    }
    if (active && /^BEGIN:(STANDARD|DAYLIGHT)$/i.test(line)) {
      child = { type: line.slice(6).toUpperCase(), properties: [] };
      depth = 2;
      continue;
    }
    if (active && /^END:(STANDARD|DAYLIGHT)$/i.test(line)) {
      if (!child) return { error: "Found an unmatched timezone observance end marker." };
      child.properties = parseProperties(child.properties);
      active.push(child);
      child = null;
      depth = 1;
      continue;
    }
    if (active && /^END:VTIMEZONE$/i.test(line)) {
      if (child) return { error: "The file contains an incomplete timezone observance." };
      records.push({ properties: parseProperties(active), observances: active.filter((item) => item && item.type) });
      active = null;
      depth = 0;
      continue;
    }
    if (active && depth === 2 && child) child.properties.push(line);
    else if (active && depth === 1 && !/^BEGIN:|^END:/i.test(line)) active.push(line);
  }
  if (active) return { error: "The file contains an incomplete VTIMEZONE record." };
  return { records };
}

function validateCalendarPropertyLines(lines) {
  const stack = [];
  for (const line of lines) {
    const begin = line.match(/^BEGIN:([A-Z0-9-]+)$/i);
    if (begin) { stack.push(begin[1].toUpperCase()); continue; }
    const end = line.match(/^END:([A-Z0-9-]+)$/i);
    if (end) { stack.pop(); continue; }
    if (!line.trim()) continue;
    const separator = findValueSeparator(line);
    if (separator < 1) return { error: "Malformed calendar property line: " + line.slice(0, 80) };
    const descriptor = splitOutsideQuotes(line.slice(0, separator), ";");
    const name = descriptor.shift();
    if (!/^[A-Z0-9-]+(?:\\.[A-Z0-9-]+)*$/i.test(name)) {
      return { error: "Invalid calendar property name: " + name };
    }
    const seenParams = new Set();
    for (const parameter of descriptor) {
      const index = parameter.indexOf("=");
      if (index < 1) {
        if (!/^[A-Z0-9-]+$/i.test(parameter)) return { error: "Invalid parameter on " + name + "." };
        continue;
      }
      const key = parameter.slice(0, index).toUpperCase();
      const value = parameter.slice(index + 1);
      if (!/^[A-Z0-9-]+$/i.test(key) || !value.trim() || seenParams.has(key)) {
        return { error: "Invalid or duplicate " + key + " parameter on " + name + "." };
      }
      seenParams.add(key);
    }
  }
  return {};
}

function validateCalendarStructure(lines) {
  const allowedChildren = {
    VCALENDAR: new Set(["VEVENT", "VTODO", "VJOURNAL", "VTIMEZONE", "VFREEBUSY", "VAVAILABILITY", "VLOCATION", "VRESOURCE", "PARTICIPANT"]),
    VEVENT: new Set(["VALARM", "VLOCATION", "VRESOURCE", "PARTICIPANT"]),
    VTODO: new Set(["VALARM"]),
    VTIMEZONE: new Set(["STANDARD", "DAYLIGHT"]),
    VAVAILABILITY: new Set(["AVAILABLE"]),
  };
  const stack = [];
  let rootSeen = false;

  for (const line of lines) {
    const begin = line.match(/^BEGIN:([A-Z0-9-]+)$/i);
    if (begin) {
      const name = begin[1].toUpperCase();
      if (!stack.length) {
        if (name !== "VCALENDAR" || rootSeen) {
          return { error: "Calendar components must be inside exactly one VCALENDAR block." };
        }
        rootSeen = true;
      } else {
        const parent = stack[stack.length - 1];
        if (!allowedChildren[parent]?.has(name)) {
          return { error: "Unsupported or misplaced " + name + " component inside " + parent + "." };
        }
      }
      stack.push(name);
      continue;
    }

    const end = line.match(/^END:([A-Z0-9-]+)$/i);
    if (end) {
      const name = end[1].toUpperCase();
      if (stack[stack.length - 1] !== name) {
        const parent = stack[stack.length - 2];
        if (name === "VCALENDAR" && stack.length > 1) {
          return { error: "The file contains an incomplete " + stack[stack.length - 1] + " component." };
        }
        if (parent === name) {
          return { error: "The file contains an incomplete " + stack[stack.length - 1] + " component." };
        }
        return { error: "Found an unmatched or misplaced END:" + name + " marker." };
      }
      stack.pop();
      continue;
    }

    if (!stack.length && line.trim()) {
      return { error: "Calendar properties and components must be inside the VCALENDAR block." };
    }
  }

  if (stack.length) return { error: "The file contains an incomplete " + stack[stack.length - 1] + " component." };
  if (!rootSeen) return { error: "The file must contain one VCALENDAR block." };
  return {};
}

function isValidCalendarDate(value) {
  const match = String(value || "").match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isValidCalendarDateTime(value) {
  const match = String(value || "").match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i);
  if (!match || !isValidCalendarDate(match[1] + match[2] + match[3])) return false;
  return Number(match[4]) <= 23 && Number(match[5]) <= 59 && Number(match[6]) <= 60;
}

function validateCalendarPropertyParameters(properties, label) {
  const dateTimeProperties = new Set(["DTSTART", "DTEND", "DUE", "DTSTAMP", "CREATED", "LAST-MODIFIED", "RECURRENCE-ID", "EXDATE", "RDATE"]);
  const dateOrDateTimeProperties = new Set(["DTSTART", "DTEND", "DUE", "DTSTAMP", "CREATED", "LAST-MODIFIED", "RECURRENCE-ID", "EXDATE", "RDATE", "TRIGGER"]);
  for (const property of properties || []) {
    const valueType = String(property.params?.VALUE || "").toUpperCase();
    const tzid = property.params?.TZID;
    if (valueType && (!dateOrDateTimeProperties.has(property.name) || !["DATE", "DATE-TIME"].includes(valueType))) {
      return { error: "Invalid VALUE parameter on " + property.name + " in " + label + "." };
    }
    if (tzid && (!dateTimeProperties.has(property.name) || valueType === "DATE" || /Z$/i.test(property.value))) {
      return { error: "TZID is not compatible with " + property.name + " value in " + label + "." };
    }
    if (valueType === "DATE-TIME" && !isValidCalendarDateTime(property.value)) {
      return { error: "Invalid DATE-TIME value on " + property.name + " in " + label + "." };
    }
    if (valueType === "DATE" && !isValidCalendarDate(property.value)) {
      return { error: "Invalid DATE value on " + property.name + " in " + label + "." };
    }
  }
  return {};
}

function requireCalendarProperties(properties, required, label) {
  const names = new Set((properties || []).map((property) => property.name));
  const missing = required.filter((name) => !names.has(name));
  return missing.length ? { error: "Missing required " + missing.join(", ") + " property in " + label + "." } : {};
}

function validateCalendarProperties(properties, label) {
  const dateProperties = new Set(["DTSTART", "DTEND", "DUE", "DTSTAMP", "CREATED", "LAST-MODIFIED", "RECURRENCE-ID"]);
  const singletonProperties = new Set(["UID", "DTSTART", "DTEND", "DUE", "DTSTAMP", "CREATED", "LAST-MODIFIED", "RECURRENCE-ID", "RRULE", "EXRULE", "ACTION", "TRIGGER", "REPEAT", "DURATION", "TZID", "TZOFFSETFROM", "TZOFFSETTO"]);
  const seen = new Set();
  for (const property of properties || []) {
    if (singletonProperties.has(property.name)) {
      if (seen.has(property.name)) return { error: "Duplicate " + property.name + " property in " + label + "." };
      seen.add(property.name);
    }
    if (dateProperties.has(property.name)) {
      const isDate = String(property.params?.VALUE || "").toUpperCase() === "DATE" ||
        (property.name === "DTSTART" || property.name === "DTEND" || property.name === "DUE" || property.name === "RECURRENCE-ID") && /^\d{8}$/.test(property.value);
      const valid = isDate ? isValidCalendarDate(property.value) : isValidCalendarDateTime(property.value);
      if (!valid) return { error: "Invalid " + property.name + " date/time value in " + label + ": " + property.value };
    }

    if (property.name === "RRULE" || property.name === "EXRULE") {
      const parts = String(property.value || "").split(";");
      const rule = {};
      for (const part of parts) {
        const separator = part.indexOf("=");
        if (separator < 1) return { error: "Invalid " + property.name + " recurrence rule in " + label + "." };
        const key = part.slice(0, separator).toUpperCase();
        if (Object.prototype.hasOwnProperty.call(rule, key)) return { error: "Duplicate " + key + " in " + property.name + " recurrence rule in " + label + "." };
        rule[key] = part.slice(separator + 1).toUpperCase();
      }
      if (!["SECONDLY", "MINUTELY", "HOURLY", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(rule.FREQ)) {
        return { error: "Invalid or missing FREQ in " + property.name + " recurrence rule in " + label + "." };
      }
      for (const key of ["COUNT", "INTERVAL"]) {
        if (rule[key] !== undefined && (!/^\d+$/.test(rule[key]) || Number(rule[key]) < 1)) {
          return { error: "Invalid " + key + " in " + property.name + " recurrence rule in " + label + "." };
        }
      }
      if (rule.UNTIL !== undefined && !(isValidCalendarDate(rule.UNTIL) || isValidCalendarDateTime(rule.UNTIL))) {
        return { error: "Invalid UNTIL in " + property.name + " recurrence rule in " + label + "." };
      }
      if (rule.BYDAY !== undefined && !rule.BYDAY.split(",").every((day) => /^([+-]?[1-5])?(MO|TU|WE|TH|FR|SA|SU)$/.test(day))) {
        return { error: "Invalid BYDAY in " + property.name + " recurrence rule in " + label + "." };
      }
    }
  }
  return {};
}

function isValidCalendarDuration(value, allowNegative = false) {
  const pattern = allowNegative
    ? /^([+-])?P(?=\d|T\d)(?:\d+W|(?:(?:\d+D)?(?:T(?:\d+H)?(?:\d+M)?(?:\d+S)?)?))$/
    : /^P(?=\d|T\d)(?:\d+W|(?:(?:\d+D)?(?:T(?:\d+H)?(?:\d+M)?(?:\d+S)?)?))$/;
  return pattern.test(String(value || "")) && !/T$/.test(String(value || ""));
}

function isValidUtcDateTime(value) {
  return /Z$/i.test(String(value || "")) && isValidCalendarDateTime(value);
}

function validateAlarm(properties, label) {
  const get = (name) => (properties || []).find((item) => item.name === name);
  const action = get("ACTION")?.value?.toUpperCase();
  const trigger = get("TRIGGER");
  if (!["AUDIO", "DISPLAY", "EMAIL"].includes(action)) {
    return { error: "Invalid or missing VALARM ACTION in " + label + "." };
  }
  if (!trigger) return { error: "Missing VALARM TRIGGER in " + label + "." };
  if (String(trigger.params?.VALUE || "").toUpperCase() === "DATE-TIME") {
    if (!isValidUtcDateTime(trigger.value)) return { error: "Invalid absolute VALARM TRIGGER in " + label + "." };
  } else if (!isValidCalendarDuration(trigger.value, true)) {
    return { error: "Invalid VALARM TRIGGER duration in " + label + "." };
  }
  const repeat = get("REPEAT");
  const duration = get("DURATION");
  if (Boolean(repeat) !== Boolean(duration)) {
    return { error: "VALARM REPEAT and DURATION must be supplied together in " + label + "." };
  }
  if (repeat && (!/^\d+$/.test(repeat.value) || Number(repeat.value) < 1 || !isValidCalendarDuration(duration.value))) {
    return { error: "Invalid VALARM REPEAT or DURATION in " + label + "." };
  }
  return {};
}

function validateFreeBusy(properties, label) {
  const start = (properties || []).find((item) => item.name === "DTSTART");
  const end = (properties || []).find((item) => item.name === "DTEND");
  if (start && !isValidUtcDateTime(start.value)) return { error: "VFREEBUSY DTSTART must be a valid UTC date-time in " + label + "." };
  if (end && !isValidUtcDateTime(end.value)) return { error: "VFREEBUSY DTEND must be a valid UTC date-time in " + label + "." };
  for (const property of (properties || []).filter((item) => item.name === "FREEBUSY")) {
    for (const period of String(property.value || "").split(",")) {
      const parts = period.split("/");
      if (parts.length !== 2 || !isValidUtcDateTime(parts[0]) ||
          !(isValidUtcDateTime(parts[1]) || isValidCalendarDuration(parts[1]))) {
        return { error: "Invalid FREEBUSY period in " + label + ": " + period };
      }
    }
    const fbtype = String(property.params?.FBTYPE || "BUSY").toUpperCase();
    if (!["FREE", "BUSY", "BUSY-UNAVAILABLE", "BUSY-TENTATIVE"].includes(fbtype)) {
      return { error: "Invalid FREEBUSY FBTYPE in " + label + "." };
    }
  }
  return {};
}

function validateTimezoneOffsets(properties, label) {
  for (const property of properties || []) {
    if (property.name !== "TZOFFSETFROM" && property.name !== "TZOFFSETTO") continue;
    const match = String(property.value || "").match(/^([+-])(\d{2})(\d{2})(\d{2})?$/);
    if (!match || Number(match[2]) > 23 || Number(match[3]) > 59 || (match[4] && Number(match[4]) > 59)) {
      return { error: "Invalid " + property.name + " timezone offset in " + label + "." };
    }
  }
  return {};
}

function validateParsedCalendarRecords(parsed) {
  const groups = [
    ["VEVENT", parsed.records],
    ["VTODO", parsed.todos],
    ["VJOURNAL", parsed.journals],
    ["VFREEBUSY", parsed.freebusy],
    ["VLOCATION", parsed.locations],
    ["VRESOURCE", parsed.resources],
    ["PARTICIPANT", parsed.participants],
  ];
  for (const [name, records] of groups) {
    for (let index = 0; index < (records || []).length; index += 1) {
      const record = records[index];
      const label = name + " #" + (index + 1);
      const required = ["VEVENT", "VTODO", "VJOURNAL", "VFREEBUSY", "VAVAILABILITY"].includes(name) ? ["UID"] : [];
      const requiredResult = requireCalendarProperties(record, required, label);
      if (requiredResult.error) return requiredResult;
      const parameterResult = validateCalendarPropertyParameters(record, label);
      if (parameterResult.error) return parameterResult;
      const result = validateCalendarProperties(record, label);
      if (result.error) return result;
      for (const childName of ["alarms", "locations", "resources", "participants"]) {
        for (const child of record[childName] || []) {
          const childLabel = name + " nested " + childName;
          const childParameterResult = validateCalendarPropertyParameters(child, childLabel);
          if (childParameterResult.error) return childParameterResult;
          const childResult = validateCalendarProperties(child, childLabel);
          if (childResult.error) return childResult;
          if (childName === "alarms") {
            const alarmResult = validateAlarm(child, name + " #" + (index + 1));
            if (alarmResult.error) return alarmResult;
          }
        }
      }
      if (name === "VFREEBUSY") {
        const freeBusyResult = validateFreeBusy(record, name + " #" + (index + 1));
        if (freeBusyResult.error) return freeBusyResult;
      }
    }
  }
  for (let index = 0; index < (parsed.timezones || []).length; index += 1) {
    const timezone = parsed.timezones[index];
    const timezoneRequired = requireCalendarProperties(timezone.properties, ["TZID"], "VTIMEZONE #" + (index + 1));
    if (timezoneRequired.error) return timezoneRequired;
    for (const observance of timezone.observances || []) {
      const observanceRequired = requireCalendarProperties(observance.properties, ["DTSTART", "TZOFFSETFROM", "TZOFFSETTO"], "VTIMEZONE observance");
      if (observanceRequired.error) return observanceRequired;
      const parameterResult = validateCalendarPropertyParameters(observance.properties, "VTIMEZONE observance");
      if (parameterResult.error) return parameterResult;
      const result = validateCalendarProperties(observance.properties, "VTIMEZONE observance");
      if (result.error) return result;
      const offsetResult = validateTimezoneOffsets(observance.properties, "VTIMEZONE observance");
      if (offsetResult.error) return offsetResult;
    }
  }
  for (let index = 0; index < (parsed.availabilities || []).length; index += 1) {
    const availability = parsed.availabilities[index];
    const result = validateCalendarProperties(availability.properties, "VAVAILABILITY");
    if (result.error) return result;
    for (const slot of availability.available || []) {
      const requiredSlot = requireCalendarProperties(slot, ["DTSTART"], "AVAILABLE");
      if (requiredSlot.error) return requiredSlot;
      const parameterResult = validateCalendarPropertyParameters(slot, "AVAILABLE");
      if (parameterResult.error) return parameterResult;
      const slotResult = validateCalendarProperties(slot, "AVAILABLE");
      if (slotResult.error) return slotResult;
    }
  }
  return {};
}

function validateCalendarMetadata(lines) {
  const allowedMethods = new Set(["PUBLISH", "REQUEST", "REPLY", "ADD", "CANCEL", "REFRESH", "COUNTER", "DECLINECOUNTER"]);
  const singleton = new Set(["VERSION", "PRODID", "CALSCALE", "METHOD"]);
  const values = {};
  const seen = new Set();
  const stack = [];
  for (const line of lines) {
    const begin = line.match(/^BEGIN:([A-Z0-9-]+)$/i);
    if (begin) { stack.push(begin[1].toUpperCase()); continue; }
    const end = line.match(/^END:([A-Z0-9-]+)$/i);
    if (end) { stack.pop(); continue; }
    const separator = findValueSeparator(line);
    if (separator < 1) continue;
    const name = splitOutsideQuotes(line.slice(0, separator), ";")[0].split(".").pop().toUpperCase();
    if (stack.length !== 1 || stack[0] !== "VCALENDAR") {
      if (singleton.has(name)) return { error: name + " must appear at VCALENDAR level only." };
      continue;
    }
    if (!singleton.has(name)) continue;
    if (seen.has(name)) return { error: "Duplicate " + name + " calendar metadata property." };
    seen.add(name);
    const value = line.slice(separator + 1).trim();
    if (!value) return { error: name + " calendar metadata value cannot be empty." };
    values[name] = value;
  }
  if (values.VERSION !== undefined && values.VERSION !== "2.0") return { error: "Unsupported iCalendar VERSION; only 2.0 is supported." };
  if (values.CALSCALE !== undefined && values.CALSCALE.toUpperCase() !== "GREGORIAN") return { error: "Unsupported iCalendar CALSCALE; only GREGORIAN is supported." };
  if (values.METHOD !== undefined && !allowedMethods.has(values.METHOD.toUpperCase())) return { error: "Unsupported iCalendar METHOD value." };
  return { values };
}

export function parseCalendarSource(source) {
  const text = String(source || "");
  if (new TextEncoder().encode(text).byteLength > MAX_SOURCE_BYTES) {
    return { error: "Calendar/contact preview is limited to 2 MB." };
  }
  const lines = unfoldCalendarContactLines(text);
  const structure = validateCalendarStructure(lines);
  if (structure.error) return structure;
  const propertySyntax = validateCalendarPropertyLines(lines);
  if (propertySyntax.error) return propertySyntax;
  const calendarMetadata = validateCalendarMetadata(lines);
  if (calendarMetadata.error) return calendarMetadata;
  const rootStart = lines.filter((line) => /^BEGIN:VCALENDAR$/i.test(line)).length;
  const rootEnd = lines.filter((line) => /^END:VCALENDAR$/i.test(line)).length;
  if (rootStart !== 1 || rootEnd !== 1) {
    return { error: "The file must contain exactly one complete BEGIN:VCALENDAR / END:VCALENDAR block." };
  }
  const componentNames = ["VEVENT", "VTODO", "VJOURNAL", "VTIMEZONE", "VFREEBUSY", "VAVAILABILITY", "VLOCATION", "VRESOURCE", "PARTICIPANT"];
  const counts = componentNames.reduce((result, name) => {
    result[name] = lines.filter((line) => new RegExp("^BEGIN:" + name + "$", "i").test(line)).length;
    const ends = lines.filter((line) => new RegExp("^END:" + name + "$", "i").test(line)).length;
    if (result[name] !== ends) result.error = "The file contains an incomplete " + name + " component.";
    if (result[name] > MAX_RECORDS) result.error = "The preview supports up to " + MAX_RECORDS + " " + name + " components.";
    return result;
  }, {});
  if (counts.error) return { error: counts.error };
  const availableStarts = lines.filter((line) => /^BEGIN:AVAILABLE$/i.test(line)).length;
  const availableEnds = lines.filter((line) => /^END:AVAILABLE$/i.test(line)).length;
  if (availableStarts !== availableEnds) return { error: "The file contains an incomplete AVAILABLE component." };
  if (availableStarts > MAX_RECORDS) return { error: "The preview supports up to " + MAX_RECORDS + " AVAILABLE components." };
  if (!componentNames.some((name) => counts[name])) return { error: "No supported calendar components were found." };
  const events = counts.VEVENT ? parseRecords(text, "VEVENT") : { records: [] };
  const todos = counts.VTODO ? parseTopLevelRecords(lines, "VTODO") : { records: [] };
  const journals = counts.VJOURNAL ? parseTopLevelRecords(lines, "VJOURNAL") : { records: [] };
  const timezones = counts.VTIMEZONE ? parseTimeZoneRecords(lines) : { records: [] };
  const freebusy = counts.VFREEBUSY ? parseTopLevelRecords(lines, "VFREEBUSY") : { records: [] };
  const availabilities = counts.VAVAILABILITY ? parseAvailabilityRecords(lines) : { records: [] };
  const locations = counts.VLOCATION ? parseDirectCalendarRecords(lines, "VLOCATION") : { records: [] };
  const resources = counts.VRESOURCE ? parseDirectCalendarRecords(lines, "VRESOURCE") : { records: [] };
  const participants = counts.PARTICIPANT ? parseDirectCalendarRecords(lines, "PARTICIPANT") : { records: [] };
  for (const result of [events, todos, journals, timezones, freebusy, availabilities, locations, resources, participants]) if (result.error) return result;
  const parsed = {
    records: events.records, todos: todos.records, journals: journals.records,
    timezones: timezones.records, freebusy: freebusy.records, availabilities: availabilities.records,
    locations: locations.records, resources: resources.records, participants: participants.records,
  };
  const valueValidation = validateParsedCalendarRecords(parsed);
  if (valueValidation.error) return valueValidation;
  const method = calendarMetadata.values?.METHOD || "";
  const calendarName = lines.find((line) => /^X-WR-CALNAME:/i.test(line))?.slice(13) || "";
  return {
    records: events.records,
    todos: todos.records,
    journals: journals.records,
    timezones: timezones.records,
    freebusy: freebusy.records,
    availabilities: availabilities.records,
    locations: locations.records,
    resources: resources.records,
    participants: participants.records,
    metadata: { method, calendarName },
  };
}

function detectRasterMime(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return "image/png";
  if (bytes.length >= 6 && String.fromCharCode(...bytes.slice(0, 6)).match(/^GIF8[79]a$/)) return "image/gif";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return "";
}

function decodeValidatedBase64(value, expectedMime) {
  const normalized = String(value || "").replace(/\s/g, "");
  if (!normalized || normalized.length > 1400000 || normalized.length % 4 !== 0 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(normalized)) return "";
  try {
    const binary = atob(normalized);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return detectRasterMime(bytes) === expectedMime ? normalized : "";
  } catch {
    return "";
  }
}

export function getVCardPhotoSource(properties) {
  const photo = properties.find((property) => property.name === "PHOTO");
  if (!photo) return { source: "", external: "" };
  const value = String(photo.value || "").trim();
  const dataUri = value.match(/^data:(image\/(?:jpeg|png|gif|webp));base64,([a-z0-9+/=\r\n]+)$/i);
  if (dataUri) {
    const mime = dataUri[1].toLowerCase();
    const validated = decodeValidatedBase64(dataUri[2], mime);
    return validated ? { source: "data:" + mime + ";base64," + validated, external: "" } : { source: "", external: "" };
  }
  const mediaType = String(photo.params.MEDIATYPE || photo.params.TYPE || "").toLowerCase();
  const mime = mediaType.includes("/") ? mediaType : ({ jpeg: "image/jpeg", jpg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" }[mediaType] || "");
  const safeMime = ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(mime) ? mime : "";
  if (/^(?:b|base64)$/i.test(photo.params.ENCODING || "") && safeMime) {
    const validated = decodeValidatedBase64(value, safeMime);
    return validated ? { source: "data:" + safeMime + ";base64," + validated, external: "" } : { source: "", external: "" };
  }
  if (/^https?:\/\//i.test(value) || /^urn:/i.test(value)) return { source: "", external: value };
  return { source: "", external: "" };
}

export function parseContactSource(source) {
  const text = String(source || "");
  if (new TextEncoder().encode(text).byteLength > MAX_SOURCE_BYTES) {
    return { error: "Calendar/contact preview is limited to 2 MB." };
  }
  const lines = unfoldCalendarContactLines(text.replace(/=\r?\n/g, ""));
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
    if (active) active.push(line);
  }
  if (active) return { error: "The file contains an incomplete VCARD record." };
  return { records };
}
