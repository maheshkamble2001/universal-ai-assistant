import React, { useMemo } from "react";
import { getVCardPhotoSource, parseCalendarSource, parseContactSource } from "../../../../../utils/calendarContactParser.js";

function unescapeText(value) {
  return String(value || "").replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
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
  const linkedLocations = properties.locations || [];
  const linkedResources = properties.resources || [];
  const linkedParticipants = properties.participants || [];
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
      {linkedLocations.map((item, childIndex) => <CalendarLocationResource key={"event-location-" + childIndex} properties={item} index={childIndex} kind="location" />)}
      {linkedResources.map((item, childIndex) => <CalendarLocationResource key={"event-resource-" + childIndex} properties={item} index={childIndex} kind="resource" />)}
      {linkedParticipants.map((item, childIndex) => <CalendarParticipant key={"event-participant-" + childIndex} properties={item} index={childIndex} />)}
      {(properties.alarms || []).map((alarm, alarmIndex) => {
        const alarmValue = (name) => alarm.find((property) => property.name === name)?.value || "";
        return <div key={alarmIndex} className="mt-2 rounded-md border border-amber-900/50 bg-amber-950/20 p-2">
          <p className="text-[11px] font-semibold text-amber-200">Reminder {alarmIndex + 1}</p>
          <Field label="Trigger" value={alarmValue("TRIGGER")} />
          <Field label="Action" value={alarmValue("ACTION")} />
          <Field label="Description" value={unescapeText(alarmValue("DESCRIPTION"))} />
          <Field label="Repeat" value={alarmValue("REPEAT") && alarmValue("DURATION") ? alarmValue("REPEAT") + " × " + alarmValue("DURATION") : ""} />
        </div>;
      })}
    </dl>
  </article>;
}

function CalendarTask({ properties, index }) {
  const value = (name) => unescapeText(getValue(properties, name));
  const due = properties.find((property) => property.name === "DUE");
  const start = properties.find((property) => property.name === "DTSTART");
  const completed = properties.find((property) => property.name === "COMPLETED");
  return <article className="rounded-lg border border-gray-800 bg-gray-900/60 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {value("SUMMARY") || "Untitled task"}</h4>
    <dl className="mt-2">
      <Field label="Status" value={value("STATUS")} />
      <Field label="Priority" value={value("PRIORITY")} />
      <Field label="Start" value={formatCalendarDate(start?.value, start?.params)} />
      <Field label="Due" value={formatCalendarDate(due?.value, due?.params)} />
      <Field label="Completed" value={formatCalendarDate(completed?.value, completed?.params)} />
      <Field label="Percent complete" value={value("PERCENT-COMPLETE") && value("PERCENT-COMPLETE") + "%"} />
      <Field label="Assigned to" value={properties.filter((property) => property.name === "ATTENDEE").map(formatCalendarPerson).join("\\n")} />
      <Field label="Organizer" value={formatCalendarPerson(properties.find((property) => property.name === "ORGANIZER"))} />
      <Field label="Description" value={value("DESCRIPTION")} />
      <Field label="Location" value={value("LOCATION")} />
      <Field label="Categories" value={value("CATEGORIES")} />
      <Field label="Repeat rule" value={value("RRULE")} />
      <Field label="Created" value={formatCalendarDate(value("CREATED"))} />
      <Field label="Last updated" value={formatCalendarDate(value("LAST-MODIFIED"))} />
      <Field label="URL" value={value("URL")} />
      <Field label="Related item" value={value("RELATED-TO")} />
      <Field label="Task ID" value={value("UID")} />
      {(properties.alarms || []).map((alarm, alarmIndex) => {
        const alarmValue = (name) => unescapeText(getValue(alarm, name));
        return <div key={"task-reminder-" + alarmIndex} className="mt-2 rounded-md border border-amber-900/50 bg-amber-950/20 p-2">
          <p className="text-[11px] font-semibold text-amber-200">Reminder {alarmIndex + 1}</p>
          <Field label="Trigger" value={alarmValue("TRIGGER")} />
          <Field label="Action" value={alarmValue("ACTION")} />
          <Field label="Description" value={alarmValue("DESCRIPTION")} />
          <Field label="Repeat" value={alarmValue("REPEAT") && alarmValue("DURATION") ? alarmValue("REPEAT") + " × " + alarmValue("DURATION") : ""} />
        </div>;
      })}
    </dl>
  </article>;
}

function CalendarJournal({ properties, index }) {
  const value = (name) => unescapeText(getValue(properties, name));
  const date = properties.find((property) => property.name === "DTSTART");
  const organizer = formatCalendarPerson(properties.find((property) => property.name === "ORGANIZER"));
  const attendees = properties.filter((property) => property.name === "ATTENDEE").map(formatCalendarPerson);
  return <article className="rounded-lg border border-gray-800 bg-gray-900/60 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {value("SUMMARY") || "Untitled journal entry"}</h4>
    <dl className="mt-2">
      <Field label="Date" value={formatCalendarDate(date?.value, date?.params)} />
      <Field label="Status" value={value("STATUS")} />
      <Field label="Description" value={value("DESCRIPTION")} />
      <Field label="Categories" value={value("CATEGORIES")} />
      <Field label="Organizer" value={organizer} />
      <Field label="Attendees" value={attendees.join("\n")} />
      <Field label="Privacy" value={value("CLASS")} />
      <Field label="Created" value={formatCalendarDate(value("CREATED"))} />
      <Field label="Timestamp" value={formatCalendarDate(value("DTSTAMP"))} />
      <Field label="Last updated" value={formatCalendarDate(value("LAST-MODIFIED"))} />
      <Field label="Sequence" value={value("SEQUENCE")} />
      <Field label="URL" value={value("URL")} />
      <Field label="Related item" value={value("RELATED-TO")} />
      <Field label="Request status" value={value("REQUEST-STATUS")} />
      <Field label="Entry ID" value={value("UID")} />
    </dl>
  </article>;
}

function CalendarTimeZone({ timezone, index }) {
  const properties = timezone.properties || [];
  const value = (name) => unescapeText(getValue(properties, name));
  return <article className="rounded-lg border border-sky-900/50 bg-sky-950/10 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {value("TZID") || "Unnamed time zone"}</h4>
    <dl className="mt-2">
      <Field label="Location" value={value("TZNAME")} />
      <Field label="URL" value={value("TZURL")} />
      <Field label="Last updated" value={formatCalendarDate(value("LAST-MODIFIED"))} />
      {(timezone.observances || []).map((observance, observanceIndex) => {
        const observanceValue = (name) => unescapeText(getValue(observance.properties, name));
        return <div key={observanceIndex} className="mt-2 rounded-md border border-gray-800 p-2">
          <p className="text-[11px] font-semibold text-sky-200">{observance.type === "DAYLIGHT" ? "Daylight saving time" : "Standard time"}</p>
          <Field label="Name" value={observanceValue("TZNAME")} />
          <Field label="Starts" value={formatCalendarDate(observance.properties.find((property) => property.name === "DTSTART")?.value)} />
          <Field label="Offset from" value={observanceValue("TZOFFSETFROM")} />
          <Field label="Offset to" value={observanceValue("TZOFFSETTO")} />
          <Field label="Repeat rule" value={observanceValue("RRULE")} />
          <Field label="R dates" value={observance.properties.filter((property) => property.name === "RDATE").map((property) => property.value).join(", ")} />
        </div>;
      })}
    </dl>
  </article>;
}

function CalendarFreeBusy({ properties, index }) {
  const value = (name) => unescapeText(getValue(properties, name));
  const organizer = formatCalendarPerson(properties.find((property) => property.name === "ORGANIZER"));
  const attendees = properties.filter((property) => property.name === "ATTENDEE").map(formatCalendarPerson);
  const periods = properties.filter((property) => property.name === "FREEBUSY");
  return <article className="rounded-lg border border-indigo-900/50 bg-indigo-950/10 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {value("SUMMARY") || "Free/busy schedule"}</h4>
    <dl className="mt-2">
      <Field label="Start" value={formatCalendarDate(properties.find((property) => property.name === "DTSTART")?.value, properties.find((property) => property.name === "DTSTART")?.params)} />
      <Field label="End" value={formatCalendarDate(properties.find((property) => property.name === "DTEND")?.value, properties.find((property) => property.name === "DTEND")?.params)} />
      <Field label="Organizer" value={organizer} />
      <Field label="Attendees" value={attendees.join("\n")} />
      <Field label="UID" value={value("UID")} />
      {periods.map((property, periodIndex) => {
        const type = property.params.FBTYPE || "BUSY";
        const entries = property.value.split(",").map((period) => {
          const [start, end] = period.split("/");
          return start + (end ? " → " + end : "");
        });
        return <Field key={periodIndex} label={type} value={entries.join("\n")} />;
      })}
    </dl>
  </article>;
}

function CalendarAvailability({ availability, index }) {
  const properties = availability.properties || [];
  const value = (name) => unescapeText(getValue(properties, name));
  const start = properties.find((property) => property.name === "DTSTART");
  const end = properties.find((property) => property.name === "DTEND");
  return <article className="rounded-lg border border-violet-900/50 bg-violet-950/10 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {value("SUMMARY") || "Availability window"}</h4>
    <dl className="mt-2">
      <Field label="Busy type" value={value("BUSYTYPE")} />
      <Field label="Start" value={formatCalendarDate(start?.value, start?.params)} />
      <Field label="End" value={formatCalendarDate(end?.value, end?.params)} />
      <Field label="Description" value={value("DESCRIPTION")} />
      <Field label="UID" value={value("UID")} />
    </dl>
    {(availability.available || []).map((slot, slotIndex) => {
      const slotStart = slot.find((property) => property.name === "DTSTART");
      const slotEnd = slot.find((property) => property.name === "DTEND");
      const slotValue = (name) => unescapeText(getValue(slot, name));
      return <div key={slotIndex} className="mt-2 rounded-md border border-gray-800 p-2">
        <p className="text-[11px] font-semibold text-violet-200">Available period {slotIndex + 1}</p>
        <Field label="Start" value={formatCalendarDate(slotStart?.value, slotStart?.params)} />
        <Field label="End" value={formatCalendarDate(slotEnd?.value, slotEnd?.params)} />
        <Field label="Repeat rule" value={slotValue("RRULE")} />
        <Field label="Description" value={slotValue("SUMMARY") || slotValue("DESCRIPTION")} />
      </div>;
    })}
  </article>;
}

function CalendarLocationResource({ properties, index, kind }) {
  const value = (name) => unescapeText(getValue(properties, name));
  const isLocation = kind === "location";
  return <article className="rounded-lg border border-teal-900/50 bg-teal-950/10 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {value("NAME") || (isLocation ? "Unnamed location" : "Unnamed resource")}</h4>
    <dl className="mt-2">
      <Field label="Description" value={value("DESCRIPTION")} />
      <Field label={isLocation ? "Location type" : "Resource type"} value={value(isLocation ? "LOCATION-TYPE" : "RESOURCE-TYPE") || value("TYPE")} />
      <Field label="Coordinates" value={value("GEO")} />
      <Field label="Address" value={value("ADDRESS")} />
      <Field label="Capacity" value={value("CAPACITY")} />
      <Field label="Feature" value={value("FEATURE")} />
      <Field label="URL" value={value("URL")} />
      <Field label="UID" value={value("UID")} />
    </dl>
  </article>;
}

function CalendarParticipant({ properties, index }) {
  const value = (name) => unescapeText(getValue(properties, name));
  const identity = value("CALENDAR-ADDRESS") || value("EMAIL") || value("UID") || "Unnamed participant";
  return <article className="rounded-lg border border-cyan-900/50 bg-cyan-950/10 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {value("CN") || identity}</h4>
    <dl className="mt-2">
      <Field label="Calendar address" value={value("CALENDAR-ADDRESS")} />
      <Field label="Email" value={value("EMAIL")} />
      <Field label="Phone" value={value("PHONE")} />
      <Field label="Participant type" value={value("PARTICIPANT-TYPE") || value("CUTYPE")} />
      <Field label="Role" value={value("ROLE")} />
      <Field label="Participation" value={value("PARTSTAT")} />
      <Field label="Expectation" value={value("EXPECT")} />
      <Field label="RSVP" value={value("RSVP")} />
      <Field label="Delegated to" value={value("DELEGATED-TO")} />
      <Field label="Delegated from" value={value("DELEGATED-FROM")} />
      <Field label="Member" value={value("MEMBER")} />
      <Field label="Directory" value={value("DIR")} />
      <Field label="URL" value={value("URL")} />
      <Field label="UID" value={value("UID")} />
      <Field label="Description" value={value("DESCRIPTION")} />
    </dl>
  </article>;
}

function ContactCard({ properties, index }) {
  const name = formatVCardName(properties);
  const emails = formatTypedValues(properties, "EMAIL");
  const phones = formatTypedValues(properties, "TEL");
  const photo = getVCardPhotoSource(properties);
  const addresses = properties.filter((property) => property.name === "ADR").map((property) => {
    const parts = decodeVCardValue(property).split(";").filter(Boolean);
    const types = String(property.params.TYPE || "").split(",").filter(Boolean);
    return (types.length ? "[" + types.join("/") + "] " : "") + parts.join(", ");
  }).join("\n");
  return <article className="rounded-lg border border-gray-800 bg-gray-900/60 p-3">
    <h4 className="text-sm font-semibold text-gray-100">{index + 1}. {name}</h4>
    {photo.source && <img src={photo.source} alt={name + " contact"} loading="lazy" className="mt-2 h-24 w-24 rounded-lg border border-gray-700 object-cover" />}
    {photo.external && <p className="mt-2 break-all text-[10px] text-gray-500">External photo reference (not loaded): {photo.external}</p>}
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
  const parsed = useMemo(() => (
    isCalendar ? parseCalendarSource(source) : parseContactSource(source)
  ), [source, isCalendar]);
  if (parsed.error) return <div role="alert" className="rounded-lg border border-red-900/60 p-4 text-xs text-red-300">{parsed.error}</div>;
  return <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
    <header className="border-b border-gray-800 bg-gray-900 p-3">
      <h3 className="text-sm font-semibold">{fileName || (isCalendar ? "Calendar events" : "Contacts")}</h3>
      <p className="mt-1 text-[10px] text-gray-500">{isCalendar ? "iCalendar preview" : "vCard contact preview"} · {parsed.records.length + (parsed.todos?.length || 0) + (parsed.journals?.length || 0) + (parsed.timezones?.length || 0) + (parsed.freebusy?.length || 0) + (parsed.availabilities?.length || 0) + (parsed.locations?.length || 0) + (parsed.resources?.length || 0) + (parsed.participants?.length || 0)} component(s)</p>
      {isCalendar && (() => {
        const method = parsed.metadata?.method || "";
        const calendarName = parsed.metadata?.calendarName || "";
        const methodLabels = { REQUEST: "Meeting invitation", CANCEL: "Meeting cancellation", REPLY: "Attendee response", PUBLISH: "Published calendar" };
        return (method || calendarName) ? <div className="mt-2 flex flex-wrap gap-2">
          {method && <span className="rounded-md border border-emerald-800/70 bg-emerald-950/40 px-2 py-1 text-[10px] text-emerald-200">{methodLabels[method.toUpperCase()] || method}</span>}
          {calendarName && <span className="rounded-md border border-gray-700 px-2 py-1 text-[10px] text-gray-300">{unescapeText(calendarName)}</span>}
        </div> : null;
      })()}
    </header>
    <div className="grid gap-3 p-3">
      {isCalendar ? <>
        {parsed.records.map((record, index) => <CalendarEvent key={"event-" + index} properties={record} index={index} />)}
        {(parsed.todos || []).map((record, index) => <CalendarTask key={"todo-" + index} properties={record} index={index} />)}
        {(parsed.journals || []).map((record, index) => <CalendarJournal key={"journal-" + index} properties={record} index={index} />)}
        {(parsed.timezones || []).map((record, index) => <CalendarTimeZone key={"timezone-" + index} timezone={record} index={index} />)}
        {(parsed.freebusy || []).map((record, index) => <CalendarFreeBusy key={"freebusy-" + index} properties={record} index={index} />)}
        {(parsed.availabilities || []).map((record, index) => <CalendarAvailability key={"availability-" + index} availability={record} index={index} />)}
        {(parsed.locations || []).map((record, index) => <CalendarLocationResource key={"location-" + index} properties={record} index={index} kind="location" />)}
        {(parsed.resources || []).map((record, index) => <CalendarLocationResource key={"resource-" + index} properties={record} index={index} kind="resource" />)}
        {(parsed.participants || []).map((record, index) => <CalendarParticipant key={"participant-" + index} properties={record} index={index} />)}
        {!parsed.records.length && !parsed.todos?.length && !parsed.journals?.length && !parsed.timezones?.length && !parsed.freebusy?.length && !parsed.availabilities?.length && !parsed.locations?.length && !parsed.resources?.length && !parsed.participants?.length && <p className="text-xs text-gray-400">No calendar components were found.</p>}
      </> : parsed.records.map((record, index) => <ContactCard key={index} properties={record} index={index} />)}
    </div>
    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">
      Read-only preview. Recurring events and time-zone rules are shown as source rules; future occurrences are not expanded or calculated.
    </footer>
  </section>;
}
