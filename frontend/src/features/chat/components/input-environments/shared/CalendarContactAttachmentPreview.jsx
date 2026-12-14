import React, { useMemo } from "react";

const MAX_SOURCE_BYTES = 2 * 1024 * 1024;
const MAX_RECORDS = 100;

function unfoldLines(source) {
  return String(source || "").replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
}

function unescapeText(value) {
  return String(value || "").replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
}

function parseProperties(lines) {
  const properties = [];
  for (const line of lines) {
    if (!line || line.startsWith("BEGIN:") || line.startsWith("END:")) continue;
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

function getValue(properties, name) {
  return properties.find((property) => property.name === name)?.value || "";
}

function decodeVCardValue(property) {
  if (!property) return "";
  let value = property.value || "";
  if (/quoted-printable/i.test(property.params.ENCODING || "")) {
    const binary = value.replace(/=([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    try { value = new TextDecoder(property.params.CHARSET || "utf-8", { fatal: false }).decode(bytes); }
    catch { value = binary; }
  }
  return unescapeText(value);
}

function formatTypedValues(properties, name) {
  return properties.filter((property) => property.name === name).map((property) => {
    const types = String(property.params.TYPE || "").split(",").filter(Boolean);
    return (types.length ? "[" + types.join("/") + "] " : "") + decodeVCardValue(property);
  }).join("\n");
}

function formatCalendarPerson(property) {
  if (!property) return "";
  const address = unescapeText(property.value.replace(/^mailto:/i, ""));
  const displayName = unescapeText(property.params.CN || "");
  const identity = displayName && displayName.toLowerCase() !== address.toLowerCase()
    ? displayName + " <" + address + ">"
    : address;
  const details = [property.params.PARTSTAT, property.params.ROLE, property.params.RSVP === "TRUE" ? "RSVP requested" : ""].filter(Boolean);
  return identity + (details.length ? " (" + details.join(", ") + ")" : "");
}

function formatVCardName(properties) {
  const formatted = decodeVCardValue(properties.find((property) => property.name === "FN"));
  if (formatted) return formatted;
  const structured = decodeVCardValue(properties.find((property) => property.name === "N"));
  if (!structured) return "Unnamed contact";
  const [family, given, additional, prefix, suffix] = structured.split(";");
  return [prefix, given, additional, family, suffix].filter(Boolean).join(" ") || "Unnamed contact";
}

function formatCalendarDate(raw, params = {}) {
  if (!raw) return "Not specified";
  const value = String(raw);
  if (/^\d{8}$/.test(value)) return value.slice(0, 4) + "-" + value.slice(4, 6) + "-" + value.slice(6, 8) + " (all day)";
  const match = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!match) return unescapeText(value);
  const [, year, month, day, hour, minute, second = "00", utc] = match;
  const date = year + "-" + month + "-" + day;
  const time = hour + ":" + minute + ":" + second;
  const zone = utc ? " UTC" : params.TZID ? " (" + params.TZID + ")" : " (local/floating time)";
  return date + " " + time + zone;
}

function parseCalendar(source) {
  const lines = unfoldLines(source);
  const events = [];
  let active = null;
  for (const line of lines) {
    if (/^BEGIN:VEVENT$/i.test(line)) { if (!active) active = []; continue; }
    if (/^END:VEVENT$/i.test(line)) {
      if (active) events.push(parseProperties(active));
      active = null;
      if (events.length >= MAX_RECORDS) break;
      continue;
    }
    if (active) active.push(line);
  }
  return events;
}

function parseContacts(source) {
  const lines = unfoldLines(String(source || "").replace(/=\r?\n/g, ""));
  const contacts = [];
  let active = null;
  for (const line of lines) {
    if (/^BEGIN:VCARD$/i.test(line)) { if (!active) active = []; continue; }
    if (/^END:VCARD$/i.test(line)) {
      if (active) contacts.push(parseProperties(active));
      active = null;
      if (contacts.length >= MAX_RECORDS) break;
      continue;
    }
    if (active) active.push(line);
  }
  return contacts;
}

function Field({ label, value }) {
  if (!value) return null;
  return <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2 border-b border-gray-800/80 py-2 last:border-0">
    <dt className="text-[11px] text-gray-500">{label}</dt>
    <dd className="min-w-0 whitespace-pre-wrap break-words text-xs text-gray-200">{value}</dd>
  </div>;
}

function CalendarEvent({ properties, index }) {
  const summary = unescapeText(getValue(properties, "SUMMARY")) || "Untitled event";
  const start = properties.find((property) => property.name === "DTSTART");
  const end = properties.find((property) => property.name === "DTEND");
  const attendees = properties.filter((property) => property.name === "ATTENDEE").map(formatCalendarPerson);
  const organizer = formatCalendarPerson(properties.find((property) => property.name === "ORGANIZER"));
  const recurrence = getValue(properties, "RRULE");
  return <article className="rounded-lg border border-gray-800 bg-gray-900/60 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {summary}</h4>
    <dl className="mt-2">
      <Field label="Start" value={formatCalendarDate(start?.value, start?.params)} />
      <Field label="End" value={formatCalendarDate(end?.value, end?.params)} />
      <Field label="Location" value={unescapeText(getValue(properties, "LOCATION"))} />
      <Field label="Organizer" value={organizer} />
      <Field label="Attendees" value={attendees.join("\n")} />
      <Field label="Status" value={getValue(properties, "STATUS")} />
      <Field label="Availability" value={getValue(properties, "TRANSP")} />
      <Field label="Description" value={unescapeText(getValue(properties, "DESCRIPTION"))} />
      <Field label="Categories" value={unescapeText(getValue(properties, "CATEGORIES"))} />
      <Field label="Meeting URL" value={unescapeText(getValue(properties, "URL"))} />
      <Field label="Event ID" value={getValue(properties, "UID")} />
      <Field label="Original occurrence" value={formatCalendarDate(properties.find((property) => property.name === "RECURRENCE-ID")?.value, properties.find((property) => property.name === "RECURRENCE-ID")?.params)} />
      <Field label="Created" value={formatCalendarDate(getValue(properties, "CREATED"))} />
      <Field label="Last updated" value={formatCalendarDate(getValue(properties, "LAST-MODIFIED"))} />
      <Field label="Priority" value={getValue(properties, "PRIORITY")} />
      <Field label="Privacy" value={getValue(properties, "CLASS")} />
      <Field label="Sequence" value={getValue(properties, "SEQUENCE")} />
      <Field label="Repeat rule" value={recurrence} />
    </dl>
  </article>;
}

function ContactCard({ properties, index }) {
  const name = formatVCardName(properties);
  const emails = formatTypedValues(properties, "EMAIL");
  const phones = formatTypedValues(properties, "TEL");
  const addresses = properties.filter((property) => property.name === "ADR").map((property) => {
    const parts = decodeVCardValue(property).split(";").filter(Boolean);
    const types = String(property.params.TYPE || "").split(",").filter(Boolean);
    return (types.length ? "[" + types.join("/") + "] " : "") + parts.join(", ");
  }).join("\n");
  return <article className="rounded-lg border border-gray-800 bg-gray-900/60 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {name}</h4>
    <dl className="mt-2">
      <Field label="Organization" value={decodeVCardValue(properties.find((property) => property.name === "ORG"))} />
      <Field label="Job title" value={decodeVCardValue(properties.find((property) => property.name === "TITLE"))} />
      <Field label="Role" value={decodeVCardValue(properties.find((property) => property.name === "ROLE"))} />
      <Field label="Nickname" value={decodeVCardValue(properties.find((property) => property.name === "NICKNAME"))} />
      <Field label="Email" value={emails} />
      <Field label="Phone" value={phones} />
      <Field label="Address" value={addresses} />
      <Field label="Website" value={decodeVCardValue(properties.find((property) => property.name === "URL"))} />
      <Field label="Birthday" value={decodeVCardValue(properties.find((property) => property.name === "BDAY"))} />
      <Field label="Notes" value={decodeVCardValue(properties.find((property) => property.name === "NOTE"))} />
      <Field label="Categories" value={decodeVCardValue(properties.find((property) => property.name === "CATEGORIES"))} />
      <Field label="Time zone" value={decodeVCardValue(properties.find((property) => property.name === "TZ"))} />
      <Field label="Last updated" value={getValue(properties, "REV")} />
      <Field label="vCard version" value={getValue(properties, "VERSION")} />
    </dl>
  </article>;
}

export default function CalendarContactAttachmentPreview({ fileName, source }) {
  const isCalendar = /\.ics$/i.test(String(fileName || ""));
  const parsed = useMemo(() => {
    const text = String(source || "");
    if (new TextEncoder().encode(text).byteLength > MAX_SOURCE_BYTES) return { error: "Calendar/contact preview is limited to 2 MB." };
    const root = isCalendar ? "VCALENDAR" : "VCARD";
    const beginRoot = (text.match(new RegExp("^BEGIN:" + root + "\\s*$", "gim")) || []).length;
    const endRoot = (text.match(new RegExp("^END:" + root + "\\s*$", "gim")) || []).length;
    if (beginRoot !== 1 || endRoot !== 1) {
      return { error: "The file must contain exactly one complete BEGIN:" + root + " / END:" + root + " block." };
    }
    const recordName = isCalendar ? "VEVENT" : "VCARD";
    const beginRecords = (text.match(new RegExp("^BEGIN:" + recordName + "\\s*$", "gim")) || []).length;
    const endRecords = (text.match(new RegExp("^END:" + recordName + "\\s*$", "gim")) || []).length;
    if (beginRecords !== endRecords) return { error: "The file contains an incomplete " + recordName + " record." };
    if (beginRecords > MAX_RECORDS) return { error: "The preview supports up to " + MAX_RECORDS + " records per file." };
    const records = isCalendar ? parseCalendar(text) : parseContacts(text);
    if (!records.length) return { error: "No complete " + recordName + " records were found." };
    return { records };
  }, [source, isCalendar]);
  if (parsed.error) return <div role="alert" className="rounded-lg border border-red-900/60 p-4 text-xs text-red-300">{parsed.error}</div>;
  return <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
    <header className="border-b border-gray-800 bg-gray-900 p-3">
      <h3 className="text-sm font-semibold">{fileName || (isCalendar ? "Calendar events" : "Contacts")}</h3>
      <p className="mt-1 text-[10px] text-gray-500">{isCalendar ? "iCalendar event preview" : "vCard contact preview"} · {parsed.records.length} record(s)</p>
      {isCalendar && (() => {
        const lines = unfoldLines(source);
        const method = lines.find((line) => /^METHOD:/i.test(line))?.slice(7) || "";
        const calendarName = lines.find((line) => /^X-WR-CALNAME:/i.test(line))?.slice(13) || "";
        const methodLabels = { REQUEST: "Meeting invitation", CANCEL: "Meeting cancellation", REPLY: "Attendee response", PUBLISH: "Published calendar" };
        return (method || calendarName) ? <div className="mt-2 flex flex-wrap gap-2">
          {method && <span className="rounded-md border border-emerald-800/70 bg-emerald-950/40 px-2 py-1 text-[10px] text-emerald-200">{methodLabels[method.toUpperCase()] || method}</span>}
          {calendarName && <span className="rounded-md border border-gray-700 px-2 py-1 text-[10px] text-gray-300">{unescapeText(calendarName)}</span>}
        </div> : null;
      })()}
    </header>
    <div className="grid gap-3 p-3">
      {parsed.records.length ? parsed.records.map((record, index) => isCalendar
        ? <CalendarEvent key={index} properties={record} index={index} />
        : <ContactCard key={index} properties={record} index={index} />)
        : <p className="text-xs text-gray-400">No {isCalendar ? "VEVENT" : "VCARD"} records were found.</p>}
    </div>
    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">
      Read-only preview. Recurring calendar events are shown as their recurrence rule; individual future occurrences are not expanded.
    </footer>
  </section>;
}
