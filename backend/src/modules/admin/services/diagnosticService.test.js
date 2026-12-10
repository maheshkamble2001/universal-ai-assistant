import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { initializeDiagnosticSchema } from "../../../database/schema/diagnosticSchema.js";
import { getDiagnosticEvents, recordDiagnosticEvent } from "./diagnosticService.js";

test("diagnostics store safe metadata only and aggregate errors", () => {
  const db = new Database(":memory:");
  try {
    db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY)");
    initializeDiagnosticSchema(db);
    recordDiagnosticEvent(db, {
      requestId: "request-1",
      userId: null,
      errorType: "DatabaseError",
      errorCode: "SQLITE_BUSY",
      httpStatus: 500,
      method: "GET",
      route: "/api/admin/diagnostics/events",
      message: "secret must not be stored",
      stack: "secret stack",
    });
    const result = getDiagnosticEvents(db, 7);
    assert.equal(result.totals.total, 1);
    assert.equal(result.totals.serverErrors, 1);
    assert.equal(result.events[0].errorCode, "SQLITE_BUSY");
    assert.equal("message" in result.events[0], false);
    assert.equal("stack" in result.events[0], false);
    initializeDiagnosticSchema(db);
  } finally {
    db.close();
  }
});
