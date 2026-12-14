import test from "node:test";
import assert from "node:assert/strict";
import { parseCalendarSource, parseContactSource } from "./calendarContactParser.js";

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
  "ATTENDEE;CN=Mahesh;PARTSTAT=ACCEPTED:mailto:mahesh@example.com",
  "DESCRIPTION:Review API\, database and\nsecurity",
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
  assert.equal(fields.find((field) => field.name === "DESCRIPTION").value, "Review API\\, database and\\nsecurity");
});

test("unfolds continuation lines in calendar records", () => {
  const source = calendar.replace("SUMMARY:Architecture review", "SUMMARY:Architecture\r\n review");
  const result = parseCalendarSource(source);
  assert.equal(result.records[0].find((field) => field.name === "SUMMARY").value, "Architecturereview");
});

test("rejects incomplete calendar envelopes and event records", () => {
  assert.match(parseCalendarSource("BEGIN:VCALENDAR\nEND:VCALENDAR").error, /No complete VEVENT/);
  assert.match(parseCalendarSource(calendar.replace("END:VEVENT", "")).error, /incomplete/);
  assert.match(parseCalendarSource(calendar.replace("END:VCALENDAR", "")).error, /exactly one complete/);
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
