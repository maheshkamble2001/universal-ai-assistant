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
