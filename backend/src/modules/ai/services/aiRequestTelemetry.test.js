import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";

import { initializeAIOperationsSchema } from "../../../database/schema/aiOperationsSchema.js";
import {
  getAIRequestSummary,
  recordAIRequestEvent,
} from "./aiRequestTelemetry.js";

function createDatabase() {
  const database = new Database(":memory:");
  database.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY);
    CREATE TABLE ai_profiles (id INTEGER PRIMARY KEY);
  `);
  initializeAIOperationsSchema(database);
  return database;
}

test("AI request telemetry records metadata without storing prompts or responses", () => {
  const database = createDatabase();
  try {
    database.prepare("INSERT INTO users (id) VALUES (1)").run();
    const id = recordAIRequestEvent(database, {
      userId: 1,
      profileId: null,
      providerName: "Example Provider",
      modelName: "example-model",
      outcome: "SUCCESS",
      httpStatus: 200,
      latencyMs: 123,
      failureCode: null,
      prompt: "must not be persisted",
      response: "must not be persisted",
    });

    const row = database.prepare("SELECT * FROM ai_request_events WHERE id = ?").get(id);
    assert.equal(row.provider_name, "Example Provider");
    assert.equal(row.model_name, "example-model");
    assert.equal(row.outcome, "SUCCESS");
    assert.equal(row.latency_ms, 123);
    assert.equal("prompt" in row, false);
    assert.equal("response" in row, false);
  } finally {
    database.close();
  }
});

test("AI request summary reports success, failure and latency aggregates", () => {
  const database = createDatabase();
  try {
    recordAIRequestEvent(database, {
      providerName: "Provider A",
      modelName: "model-a",
      outcome: "SUCCESS",
      httpStatus: 200,
      latencyMs: 100,
    });
    recordAIRequestEvent(database, {
      providerName: "Provider A",
      modelName: "model-a",
      outcome: "FAILURE",
      httpStatus: 502,
      latencyMs: 300,
      failureCode: "HTTP_502",
    });

    const summary = getAIRequestSummary(database, 7);
    assert.equal(summary.totals.totalRequests, 2);
    assert.equal(summary.totals.successfulRequests, 1);
    assert.equal(summary.totals.failedRequests, 1);
    assert.equal(summary.totals.successRate, 50);
    assert.equal(summary.totals.averageLatencyMs, 200);
    assert.equal(summary.byProvider[0].provider, "Provider A");
    assert.equal(summary.recentRequests.length, 2);
    assert.equal(summary.totals.tokenUsage, "not_available");
    assert.equal(summary.totals.costTracking, "not_available");
  } finally {
    database.close();
  }
});

test("AI request telemetry is idempotent at the schema level", () => {
  const database = createDatabase();
  try {
    initializeAIOperationsSchema(database);
    assert.equal(
      database.prepare("SELECT COUNT(*) AS total FROM sqlite_master WHERE type = 'table' AND name = 'ai_request_events'").get().total,
      1,
    );
  } finally {
    database.close();
  }
});
