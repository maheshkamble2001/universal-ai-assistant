import test from "node:test";
import assert from "node:assert/strict";
import { getVCardPhotoSource, parseCalendarSource, parseContactSource } from "./calendarContactParser.js";

const calendar = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "METHOD:REQUEST",
  "X-WR-CALNAME:Team Calendar",
  "BEGIN:VEVENT",
  "UID:meeting-1",
  "SUMMARY:Architecture review",
  "DTSTART;TZID=Asia/Kolkata:20261215T103000",
  "DTEND;TZID=Asia/Kolkata:20261215T113000",
  `ATTENDEE;CN="Doe; Jane: CEO";PARTSTAT=ACCEPTED:mailto:mahesh@example.com`,
  "DESCRIPTION:Review API" + String.fromCharCode(92) + ", database and" + String.fromCharCode(92) + "nsecurity",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

test("parses calendar metadata, timezone parameters and escaped event text", () => {
  const result = parseCalendarSource(calendar);
  assert.equal(result.error, undefined);
  assert.equal(result.metadata.method, "REQUEST");
  assert.equal(result.metadata.calendarName, "Team Calendar");
  assert.equal(result.records.length, 1);
  const fields = result.records[0];
  assert.equal(fields.find((field) => field.name === "SUMMARY").value, "Architecture review");
  assert.equal(fields.find((field) => field.name === "DTSTART").params.TZID, "Asia/Kolkata");
  assert.equal(fields.find((field) => field.name === "ATTENDEE").params.CN, "Doe; Jane: CEO");
  assert.equal(fields.find((field) => field.name === "DESCRIPTION").value, "Review API\\, database and\\nsecurity");
});

test("unfolds continuation lines in calendar records", () => {
  const source = calendar.replace("SUMMARY:Architecture review", "SUMMARY:Architecture\r\n review");
  const result = parseCalendarSource(source);
  assert.equal(result.records[0].find((field) => field.name === "SUMMARY").value, "Architecturereview");
});

test("rejects incomplete calendar envelopes and event records", () => {
  assert.match(parseCalendarSource("BEGIN:VCALENDAR\nEND:VCALENDAR").error, /No supported calendar components/);
  assert.match(parseCalendarSource(calendar.replace("END:VEVENT", "")).error, /incomplete/);
  assert.match(parseCalendarSource(calendar.replace("END:VCALENDAR", "")).error, /incomplete VCALENDAR component/);
});

test("parses multiple vCard contacts and typed fields", () => {
  const source = [
    "BEGIN:VCARD", "VERSION:3.0", "FN:Mahesh Kamble", "EMAIL;TYPE=WORK:mahesh@example.com", "TEL;TYPE=CELL:+919999999999", "END:VCARD",
    "BEGIN:VCARD", "VERSION:4.0", "N:Patil;Asha;;;",
    "ORG:Example\; Labs", "END:VCARD",
  ].join("\r\n");
  const result = parseContactSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.records.length, 2);
  assert.equal(result.records[0].find((field) => field.name === "EMAIL").params.TYPE, "WORK");
  assert.equal(result.records[1].find((field) => field.name === "N").value, "Patil;Asha;;;");
});

test("rejects incomplete, unmatched and empty vCard input", () => {
  assert.match(parseContactSource("BEGIN:VCARD\nFN:Missing end").error, /complete/);
  assert.match(parseContactSource("END:VCARD").error, /complete/);
  assert.match(parseContactSource("").error, /complete/);
});

test("enforces the 100-record limit", () => {
  const cards = Array.from({ length: 101 }, (_, index) => "BEGIN:VCARD\nFN:Contact " + index + "\nEND:VCARD").join("\n");
  assert.match(parseContactSource(cards).error, /up to 100/);
});

test("rejects calendar files larger than 2 MB", () => {
  const oversized = "BEGIN:VCALENDAR\n" + "X".repeat(2 * 1024 * 1024) + "\nEND:VCALENDAR";
  assert.match(parseCalendarSource(oversized).error, /2 MB/);
});

test("parses VTODO tasks, VJOURNAL entries and nested VTIMEZONE observances", () => {
  const source = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VTODO", "UID:task-1", "SUMMARY:Prepare release", "STATUS:IN-PROCESS",
    "DUE;TZID=Asia/Kolkata:20261220T180000", "PERCENT-COMPLETE:40", "DESCRIPTION:Finish QA", "END:VTODO",
    "BEGIN:VJOURNAL", "UID:journal-1", "DTSTART:20261214", "SUMMARY:Daily notes", "DESCRIPTION:Reviewed parser changes", "END:VJOURNAL",
    "BEGIN:VTIMEZONE", "TZID:Asia/Kolkata", "X-LIC-LOCATION:Asia/Kolkata",
    "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0530", "TZOFFSETTO:+0530", "TZNAME:IST", "END:STANDARD",
    "END:VTIMEZONE", "END:VCALENDAR",
  ].join("\r\n");
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.records.length, 0);
  assert.equal(result.todos.length, 1);
  assert.equal(result.todos[0].find((field) => field.name === "SUMMARY").value, "Prepare release");
  assert.equal(result.todos[0].find((field) => field.name === "DUE").params.TZID, "Asia/Kolkata");
  assert.equal(result.journals.length, 1);
  assert.equal(result.journals[0].find((field) => field.name === "DESCRIPTION").value, "Reviewed parser changes");
  assert.equal(result.timezones.length, 1);
  assert.equal(result.timezones[0].properties.find((field) => field.name === "TZID").value, "Asia/Kolkata");
  assert.equal(result.timezones[0].observances[0].type, "STANDARD");
  assert.equal(result.timezones[0].observances[0].properties.find((field) => field.name === "TZOFFSETTO").value, "+0530");
});

test("parses a calendar containing only a task or journal component", () => {
  const source = "BEGIN:VCALENDAR\nBEGIN:VTODO\nUID:task-only\nSUMMARY:Only task\nEND:VTODO\nEND:VCALENDAR";
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.todos.length, 1);
});

test("rejects incomplete VTODO and VTIMEZONE records", () => {
  const todo = "BEGIN:VCALENDAR\nBEGIN:VTODO\nSUMMARY:Incomplete\nEND:VCALENDAR";
  const timezone = "BEGIN:VCALENDAR\nBEGIN:VTIMEZONE\nTZID:Etc/UTC\nEND:VCALENDAR";
  assert.match(parseCalendarSource(todo).error, /incomplete VTODO/);
  assert.match(parseCalendarSource(timezone).error, /incomplete VTIMEZONE/);
});

test("parses VALARM reminders nested inside calendar events", () => {
  const source = calendar.replace(
    "END:VEVENT",
    "BEGIN:VALARM\nACTION:DISPLAY\nTRIGGER:-PT15M\nDESCRIPTION:Meeting starts soon\nEND:VALARM\nEND:VEVENT"
  );
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.records[0].alarms.length, 1);
  assert.equal(result.records[0].alarms[0].find((field) => field.name === "TRIGGER").value, "-PT15M");
  assert.equal(result.records[0].alarms[0].find((field) => field.name === "ACTION").value, "DISPLAY");
});


test("parses VFREEBUSY periods with their FBTYPE classifications", () => {
  const source = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VFREEBUSY", "UID:busy-1", "DTSTART:20261214T000000Z", "DTEND:20261215T000000Z",
    "ORGANIZER:mailto:owner@example.com",
    "FREEBUSY;FBTYPE=BUSY:20261214T090000Z/20261214T100000Z,20261214T130000Z/20261214T140000Z",
    "FREEBUSY;FBTYPE=BUSY-TENTATIVE:20261214T150000Z/20261214T153000Z",
    "END:VFREEBUSY", "END:VCALENDAR",
  ].join("\r\n");
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.freebusy.length, 1);
  assert.equal(result.freebusy[0].filter((field) => field.name === "FREEBUSY").length, 2);
  assert.equal(result.freebusy[0].find((field) => field.name === "FREEBUSY").params.FBTYPE, "BUSY");
});

test("parses VAVAILABILITY with nested AVAILABLE periods", () => {
  const source = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VAVAILABILITY", "UID:availability-1", "SUMMARY:Working hours",
    "DTSTART;TZID=Asia/Kolkata:20261214T090000", "DTEND;TZID=Asia/Kolkata:20261214T180000",
    "BUSYTYPE:BUSY-UNAVAILABLE",
    "BEGIN:AVAILABLE", "DTSTART;TZID=Asia/Kolkata:20261214T100000",
    "DTEND;TZID=Asia/Kolkata:20261214T130000", "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "END:AVAILABLE",
    "END:VAVAILABILITY", "END:VCALENDAR",
  ].join("\r\n");
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.availabilities.length, 1);
  assert.equal(result.availabilities[0].available.length, 1);
  assert.equal(result.availabilities[0].properties.find((field) => field.name === "BUSYTYPE").value, "BUSY-UNAVAILABLE");
  assert.equal(result.availabilities[0].available[0].find((field) => field.name === "RRULE").value, "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
});

test("accepts calendars containing only free-busy or availability components", () => {
  const freebusy = parseCalendarSource("BEGIN:VCALENDAR\nBEGIN:VFREEBUSY\nUID:free\nEND:VFREEBUSY\nEND:VCALENDAR");
  const availability = parseCalendarSource("BEGIN:VCALENDAR\nBEGIN:VAVAILABILITY\nUID:available\nBEGIN:AVAILABLE\nDTSTART:20261214T090000Z\nEND:AVAILABLE\nEND:VAVAILABILITY\nEND:VCALENDAR");
  assert.equal(freebusy.error, undefined);
  assert.equal(freebusy.freebusy.length, 1);
  assert.equal(availability.error, undefined);
  assert.equal(availability.availabilities[0].available.length, 1);
});

test("rejects incomplete VFREEBUSY, VAVAILABILITY and AVAILABLE components", () => {
  const freebusy = "BEGIN:VCALENDAR\nBEGIN:VFREEBUSY\nUID:x\nEND:VCALENDAR";
  const availability = "BEGIN:VCALENDAR\nBEGIN:VAVAILABILITY\nUID:x\nEND:VCALENDAR";
  const available = "BEGIN:VCALENDAR\nBEGIN:VAVAILABILITY\nBEGIN:AVAILABLE\nDTSTART:20261214T090000Z\nEND:VAVAILABILITY\nEND:VCALENDAR";
  assert.match(parseCalendarSource(freebusy).error, /incomplete VFREEBUSY/);
  assert.match(parseCalendarSource(availability).error, /incomplete VAVAILABILITY/);
  assert.match(parseCalendarSource(available).error, /incomplete AVAILABLE/);
});

test("rejects mismatched calendar markers and misplaced nested components", () => {
  const mismatched = [
    "BEGIN:VCALENDAR", "BEGIN:VEVENT", "UID:event-1", "END:VTODO",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\n");
  const misplacedAlarm = [
    "BEGIN:VCALENDAR", "BEGIN:VJOURNAL", "UID:journal-1",
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT5M", "END:VALARM",
    "END:VJOURNAL", "END:VCALENDAR",
  ].join("\n");
  const outsideRoot = [
    "BEGIN:VCALENDAR", "BEGIN:VEVENT", "END:VEVENT", "END:VCALENDAR",
    "BEGIN:VTODO", "END:VTODO",
  ].join("\n");

  assert.match(parseCalendarSource(mismatched).error, /unmatched or misplaced/);
  assert.match(parseCalendarSource(misplacedAlarm).error, /Unsupported or misplaced VALARM/);
  assert.match(parseCalendarSource(outsideRoot).error, /inside exactly one VCALENDAR/);
});

test("validates calendar dates, date-times and recurrence rules", () => {
  const makeCalendar = (property, component = "VEVENT") => [
    "BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:" + component,
    "UID:validation-test", property, "END:" + component, "END:VCALENDAR",
  ].join("\n");

  assert.equal(parseCalendarSource(makeCalendar("DTSTART;VALUE=DATE:20261215")).error, undefined);
  assert.equal(parseCalendarSource(makeCalendar("DTSTART:20261215T103000Z")).error, undefined);
  assert.match(parseCalendarSource(makeCalendar("DTSTART;VALUE=DATE:20261340")).error, /Invalid (DATE|DTSTART)/);
  assert.match(parseCalendarSource(makeCalendar("DTSTART:20261215T256100Z")).error, /Invalid DTSTART/);
  assert.equal(parseCalendarSource(makeCalendar("RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE")).error, undefined);
  assert.match(parseCalendarSource(makeCalendar("RRULE:INTERVAL=0;FREQ=DAILY")).error, /Invalid INTERVAL/);
  assert.match(parseCalendarSource(makeCalendar("RRULE:FREQ=FORTNIGHTLY")).error, /Invalid or missing FREQ/);
  assert.match(parseCalendarSource(makeCalendar("RRULE:FREQ=DAILY;FREQ=WEEKLY")).error, /Duplicate FREQ/);
});

test("validates VALARM triggers, repeat intervals and required properties", () => {
  const makeAlarm = (fields) => [
    "BEGIN:VCALENDAR", "BEGIN:VEVENT", "UID:alarm-check",
    "BEGIN:VALARM", ...fields, "END:VALARM", "END:VEVENT", "END:VCALENDAR",
  ].join("\n");
  assert.equal(parseCalendarSource(makeAlarm(["ACTION:DISPLAY", "TRIGGER:-PT15M"])).error, undefined);
  assert.equal(parseCalendarSource(makeAlarm(["ACTION:DISPLAY", "TRIGGER;VALUE=DATE-TIME:20261215T090000Z"])).error, undefined);
  assert.match(parseCalendarSource(makeAlarm(["ACTION:DISPLAY", "TRIGGER;VALUE=DATE-TIME:20261215T090000"])).error, /absolute VALARM TRIGGER/);
  assert.match(parseCalendarSource(makeAlarm(["ACTION:DISPLAY", "TRIGGER:-PT15X"])).error, /TRIGGER duration/);
  assert.match(parseCalendarSource(makeAlarm(["ACTION:DISPLAY", "TRIGGER:-PT5M", "REPEAT:2"])).error, /must be supplied together/);
  assert.match(parseCalendarSource(makeAlarm(["ACTION:DISPLAY", "TRIGGER:-PT5M", "REPEAT:0", "DURATION:PT5M"])).error, /REPEAT or DURATION/);
});

test("validates VFREEBUSY UTC periods and timezone offsets", () => {
  const makeFreeBusy = (period) => [
    "BEGIN:VCALENDAR", "BEGIN:VFREEBUSY", "UID:busy-check",
    "FREEBUSY:" + period, "END:VFREEBUSY", "END:VCALENDAR",
  ].join("\n");
  assert.equal(parseCalendarSource(makeFreeBusy("20261215T090000Z/20261215T100000Z")).error, undefined);
  assert.equal(parseCalendarSource(makeFreeBusy("20261215T090000Z/PT1H")).error, undefined);
  assert.match(parseCalendarSource(makeFreeBusy("20261215T090000/20261215T100000Z")).error, /FREEBUSY period/);
  assert.match(parseCalendarSource(makeFreeBusy("20261215T090000Z/not-a-time")).error, /FREEBUSY period/);

  const timezone = (offset) => [
    "BEGIN:VCALENDAR", "BEGIN:VTIMEZONE", "TZID:Custom/Zone",
    "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:" + offset,
    "TZOFFSETTO:+0530", "END:STANDARD", "END:VTIMEZONE", "END:VCALENDAR",
  ].join("\n");
  assert.equal(parseCalendarSource(timezone("+0530")).error, undefined);
  assert.match(parseCalendarSource(timezone("+2560")).error, /timezone offset/);
});

test("decodes only supported embedded raster vCard photos", () => {
  const properties = [{ name: "PHOTO", params: { ENCODING: "b", TYPE: "JPEG" }, value: "/9j/4AAQSkZJRg==" }];
  assert.equal(getVCardPhotoSource(properties).source, "data:image/jpeg;base64,/9j/4AAQSkZJRg==");
  assert.equal(getVCardPhotoSource([{ name: "PHOTO", params: { ENCODING: "b", TYPE: "JPEG" }, value: "not-valid-base64!" }]).source, "");
  assert.equal(getVCardPhotoSource([{ name: "PHOTO", params: { ENCODING: "b", TYPE: "PNG" }, value: "/9j/4AAQSkZJRg==" }]).source, "");
  assert.equal(getVCardPhotoSource([{ name: "PHOTO", params: {}, value: "data:image/png;base64,/9j/4AAQSkZJRg==" }]).source, "");
  assert.equal(getVCardPhotoSource([{ name: "PHOTO", params: { TYPE: "SVG" }, value: "PHN2Zz4=" }]).source, "");
  assert.equal(getVCardPhotoSource([{ name: "PHOTO", params: {}, value: "https://example.com/photo.jpg" }]).external, "https://example.com/photo.jpg");
});

test("supports vCard 2.1, 3.0 and 4.0 records without dropping version metadata", () => {
  const source = [
    "BEGIN:VCARD", "VERSION:2.1", "FN:Legacy Contact", "EMAIL;INTERNET;PREF:legacy@example.com", "END:VCARD",
    "BEGIN:VCARD", "VERSION:3.0", "FN:Modern Contact", "END:VCARD",
    "BEGIN:VCARD", "VERSION:4.0", "FN:Current Contact", "PHOTO;VALUE=uri;MEDIATYPE=image/jpeg:https://example.com/contact.jpg", "END:VCARD",
  ].join("\r\n");
  const result = parseContactSource(source);
  assert.equal(result.error, undefined);
  assert.deepEqual(result.records.map((record) => record.find((field) => field.name === "VERSION").value), ["2.1", "3.0", "4.0"]);
  assert.equal(result.records[0].find((field) => field.name === "EMAIL").params.TYPE, "INTERNET,PREF");
  assert.equal(result.records[0].find((field) => field.name === "EMAIL").value, "legacy@example.com");
  assert.equal(getVCardPhotoSource(result.records[2]).external, "https://example.com/contact.jpg");
});

test("preserves quoted-printable vCard metadata and handles folded soft lines", () => {
  const source = [
    "BEGIN:VCARD", "VERSION:2.1", "FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=4D=61=68=65=73=68",
    "NOTE;ENCODING=QUOTED-PRINTABLE:First=20line=",
    "=20continued", "END:VCARD",
  ].join("\r\n");
  const result = parseContactSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.records[0].find((field) => field.name === "FN").params.CHARSET, "UTF-8");
  assert.equal(result.records[0].find((field) => field.name === "FN").params.ENCODING, "QUOTED-PRINTABLE");
  assert.equal(result.records[0].find((field) => field.name === "NOTE").value, "First=20line=20continued");
});

test("parses nested VLOCATION and VRESOURCE calendar components", () => {
  const source = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VEVENT", "UID:event-with-place", "SUMMARY:Workshop",
    "BEGIN:VLOCATION", "UID:room-1", "NAME:Conference Room A",
    "DESCRIPTION:Second floor", "LOCATION-TYPE:ROOM", "GEO:18.5204;73.8567",
    "END:VLOCATION",
    "BEGIN:VRESOURCE", "UID:projector-1", "NAME:Projector",
    "DESCRIPTION:Ceiling mounted projector", "RESOURCE-TYPE:EQUIPMENT", "CAPACITY:1",
    "END:VRESOURCE", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.locations.length, 0);
  assert.equal(result.records[0].locations[0].find((field) => field.name === "NAME").value, "Conference Room A");
  assert.equal(result.records[0].locations[0].find((field) => field.name === "GEO").value, "18.5204;73.8567");
  assert.equal(result.resources.length, 0);
  assert.equal(result.records[0].resources[0].find((field) => field.name === "RESOURCE-TYPE").value, "EQUIPMENT");
  assert.equal(result.records[0].resources[0].find((field) => field.name === "CAPACITY").value, "1");
});

test("rejects incomplete VLOCATION and VRESOURCE components", () => {
  const location = "BEGIN:VCALENDAR\nBEGIN:VLOCATION\nNAME:Room\nEND:VCALENDAR";
  const resource = "BEGIN:VCALENDAR\nBEGIN:VRESOURCE\nNAME:Projector\nEND:VCALENDAR";
  assert.match(parseCalendarSource(location).error, /incomplete VLOCATION/);
  assert.match(parseCalendarSource(resource).error, /incomplete VRESOURCE/);
});


test("parses PARTICIPANT components and their scheduling identity fields", () => {
  const source = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VEVENT", "UID:participant-event", "SUMMARY:Project review",
    "BEGIN:PARTICIPANT", "UID:participant-1", "CALENDAR-ADDRESS:mailto:alex@example.com",
    "EMAIL:alex@example.com", "CN:Alex", "PARTICIPANT-TYPE:INDIVIDUAL",
    "ROLE:REQ-PARTICIPANT", "PARTSTAT:ACCEPTED", "EXPECT:FYI",
    "RSVP:FALSE", "END:PARTICIPANT", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.participants.length, 0);
  assert.equal(result.records[0].participants[0].find((field) => field.name === "CN").value, "Alex");
  assert.equal(result.records[0].participants[0].find((field) => field.name === "PARTSTAT").value, "ACCEPTED");
  assert.equal(result.records[0].participants[0].find((field) => field.name === "CALENDAR-ADDRESS").value, "mailto:alex@example.com");
});

test("rejects incomplete PARTICIPANT components", () => {
  const source = "BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:x\nBEGIN:PARTICIPANT\nCN:Alex\nEND:VEVENT\nEND:VCALENDAR";
  assert.match(parseCalendarSource(source).error, /incomplete PARTICIPANT/);
});


test("associates nested locations, resources and participants with their VEVENT", () => {
  const source = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VEVENT", "UID:linked-event", "SUMMARY:Planning",
    "BEGIN:VLOCATION", "UID:linked-room", "NAME:Room B", "END:VLOCATION",
    "BEGIN:VRESOURCE", "UID:linked-screen", "NAME:Screen", "END:VRESOURCE",
    "BEGIN:PARTICIPANT", "UID:linked-person", "CN:Sam", "END:PARTICIPANT",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].locations[0].find((field) => field.name === "NAME").value, "Room B");
  assert.equal(result.records[0].resources[0].find((field) => field.name === "NAME").value, "Screen");
  assert.equal(result.records[0].participants[0].find((field) => field.name === "CN").value, "Sam");
});

test("keeps nested subcomponents isolated between separate events", () => {
  const source = [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT", "UID:first", "BEGIN:PARTICIPANT", "CN:First", "END:PARTICIPANT", "END:VEVENT",
    "BEGIN:VEVENT", "UID:second", "END:VEVENT",
    "END:VCALENDAR",
  ].join("\n");
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.records[0].participants.length, 1);
  assert.equal(result.records[1].participants.length, 0);
});


test("keeps standalone locations, resources and participants separate from event children", () => {
  const source = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VEVENT", "UID:event-1",
    "BEGIN:VLOCATION", "UID:event-room", "NAME:Event room", "END:VLOCATION",
    "BEGIN:PARTICIPANT", "UID:event-person", "CN:Event participant", "END:PARTICIPANT",
    "END:VEVENT",
    "BEGIN:VLOCATION", "UID:standalone-room", "NAME:Shared room", "END:VLOCATION",
    "BEGIN:VRESOURCE", "UID:standalone-resource", "NAME:Shared projector", "END:VRESOURCE",
    "BEGIN:PARTICIPANT", "UID:standalone-person", "CN:Directory participant", "END:PARTICIPANT",
    "END:VCALENDAR",
  ].join("\n");
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.records[0].locations.length, 1);
  assert.equal(result.records[0].participants.length, 1);
  assert.equal(result.locations.length, 1);
  assert.equal(result.locations[0].find((field) => field.name === "NAME").value, "Shared room");
  assert.equal(result.resources.length, 1);
  assert.equal(result.resources[0].find((field) => field.name === "NAME").value, "Shared projector");
  assert.equal(result.participants.length, 1);
  assert.equal(result.participants[0].find((field) => field.name === "CN").value, "Directory participant");
});


test("parses VALARM reminders nested inside VTODO tasks", () => {
  const source = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VTODO", "UID:task-with-reminder", "SUMMARY:Submit report",
    "DUE:20261220T170000Z",
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT30M",
    "DESCRIPTION:Task due soon", "END:VALARM",
    "END:VTODO", "END:VCALENDAR",
  ].join("\n");
  const result = parseCalendarSource(source);
  assert.equal(result.error, undefined);
  assert.equal(result.todos.length, 1);
  assert.equal(result.todos[0].alarms.length, 1);
  assert.equal(result.todos[0].alarms[0].find((field) => field.name === "TRIGGER").value, "-PT30M");
  assert.equal(result.todos[0].alarms[0].find((field) => field.name === "ACTION").value, "DISPLAY");
});

test("rejects incomplete VALARM reminders nested inside VTODO tasks", () => {
  const source = [
    "BEGIN:VCALENDAR", "BEGIN:VTODO", "UID:task-1",
    "BEGIN:VALARM", "TRIGGER:-PT10M", "END:VTODO", "END:VCALENDAR",
  ].join("\n");
  assert.match(parseCalendarSource(source).error, /incomplete VALARM/);
});


test("rejects malformed calendar properties, duplicate singleton fields and duplicate parameters", () => {
  const makeCalendar = (fields) => [
    "BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", "UID:property-check",
    ...fields, "END:VEVENT", "END:VCALENDAR",
  ].join("\n");
  assert.match(parseCalendarSource(makeCalendar(["SUMMARY without separator"])).error, /Malformed calendar property/);
  assert.match(parseCalendarSource(makeCalendar(["DTSTART:20261215T090000Z", "DTSTART:20261215T100000Z"])).error, /Duplicate DTSTART/);
  assert.match(parseCalendarSource(makeCalendar(["DTSTART;TZID=Asia/Kolkata;TZID=Europe/London:20261215T090000"])).error, /duplicate TZID parameter/);
  const repeatedAttendees = parseCalendarSource(makeCalendar([
    "ATTENDEE:mailto:first@example.com", "ATTENDEE:mailto:second@example.com",
  ]));
  assert.equal(repeatedAttendees.error, undefined);
});


test("validates component-required fields and date-time parameter compatibility", () => {
  const make = (component, fields) => [
    "BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:" + component,
    ...fields, "END:" + component, "END:VCALENDAR",
  ].join("\n");
  assert.match(parseCalendarSource(make("VEVENT", ["SUMMARY:Missing UID"])).error, /Missing required UID/);
  assert.match(parseCalendarSource(make("VTIMEZONE", ["BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0000", "TZOFFSETTO:+0000", "END:STANDARD"])).error, /Missing required TZID/);
  assert.match(parseCalendarSource(make("VTIMEZONE", ["TZID:Example/Zone", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0000", "END:STANDARD"])).error, /Missing required TZOFFSETTO/);
  assert.match(parseCalendarSource(make("VEVENT", ["UID:x", "DTSTART;TZID=Asia/Kolkata;VALUE=DATE:20261215"])).error, /TZID is not compatible/);
  assert.match(parseCalendarSource(make("VEVENT", ["UID:x", "DTSTART;VALUE=TEXT:tomorrow"])).error, /Invalid VALUE parameter/);
  assert.equal(parseCalendarSource(make("VEVENT", ["UID:x", "DTSTART;TZID=Asia/Kolkata:20261215T090000"])).error, undefined);
});

 
test("validates top-level calendar metadata values, duplicates and placement", () => {
  const make = (metadata, nested = []) => [
    "BEGIN:VCALENDAR", ...metadata, "BEGIN:VEVENT", "UID:metadata-test",
    ...nested, "END:VEVENT", "END:VCALENDAR",
  ].join("\n");
  assert.equal(parseCalendarSource(make(["VERSION:2.0", "PRODID:-//Example//Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:REQUEST"])).error, undefined);
  assert.match(parseCalendarSource(make(["VERSION:3.0"])).error, /Unsupported iCalendar VERSION/);
  assert.match(parseCalendarSource(make(["VERSION:2.0", "VERSION:2.0"])).error, /Duplicate VERSION/);
  assert.match(parseCalendarSource(make(["PRODID:"])).error, /PRODID.*cannot be empty/);
  assert.match(parseCalendarSource(make(["CALSCALE:LUNAR"])).error, /Unsupported iCalendar CALSCALE/);
  assert.match(parseCalendarSource(make(["METHOD:UNKNOWN"])).error, /Unsupported iCalendar METHOD/);
  assert.match(parseCalendarSource(make(["VERSION:2.0"], ["PRODID:-//Nested//EN"])).error, /PRODID must appear at VCALENDAR level/);
});
