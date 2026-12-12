import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { createSqliteBackupSyncRuntime } from "./createSqliteBackupSyncRuntime.js";

test("uploads first, then pulls and applies each authenticated user's next page", async () => {
  const sqliteConnection = new Database(":memory:");
  const calls = [];
  const tokenRegistry = {
    getAccessToken: ({ userId }) => userId === 41 ? "access-token" : null,
    getAuthenticatedUserIds: () => [41],
  };
  const transport = {
    async pullEvents(args) {
      calls.push(["pull", args]);
      return {
        events: [{ eventId: "remote-event-1", cursor: "8" }],
        nextCursor: "8",
      };
    },
    close() { calls.push(["transport-close"]); },
  };
  const runtime = createSqliteBackupSyncRuntime({
    sqliteConnection,
    apiBaseUrl: "https://sync.example.test",
    tokenRegistry,
    encryptionContext: {},
    modelsBySource: { neon: {} },
    intervalMs: 60000,
    logger: { warn() {} },
    createTransport: () => transport,
    createWorker: () => ({
      async runOnce() {
        calls.push(["upload"]);
        return { sent: 2, failed: 0 };
      },
    }),
    createPullEngine: () => ({
      getPersistedCursor: ({ userId, deviceId }) => {
        calls.push(["cursor", { userId, deviceId }]);
        return "7";
      },
      applyPage: (page) => {
        calls.push(["apply", page]);
        return { applied: 1, conflicts: 0, duplicates: 0 };
      },
    }),
  });

  try {
    const result = await runtime.runOnce();
    assert.deepEqual(result, {
      upload: { sent: 2, failed: 0 },
      pull: { applied: 1, conflicts: 0, duplicates: 0, errors: 0 },
    });
    assert.equal(calls[0][0], "upload");
    assert.equal(calls[1][0], "cursor");
    assert.equal(calls[2][0], "pull");
    assert.equal(calls[3][0], "apply");
    assert.equal(calls[3][1].userId, 41);
    assert.equal(calls[3][1].nextCursor, "8");
    assert.equal(calls[3][1].events[0].eventId, "remote-event-1");
  } finally {
    runtime.close();
    sqliteConnection.close();
  }
  assert.deepEqual(calls.at(-1), ["transport-close"]);
});

test("records a pull error without failing the successful upload cycle", async () => {
  const sqliteConnection = new Database(":memory:");
  const runtime = createSqliteBackupSyncRuntime({
    sqliteConnection,
    apiBaseUrl: "https://sync.example.test",
    tokenRegistry: {
      getAccessToken: () => "access-token",
      getAuthenticatedUserIds: () => [52],
    },
    encryptionContext: {},
    modelsBySource: { neon: {} },
    intervalMs: 60000,
    logger: { warn() {} },
    createTransport: () => ({
      async pullEvents() { throw Object.assign(new Error("temporary network issue"), { code: "NETWORK_ERROR" }); },
      close() {},
    }),
    createWorker: () => ({ async runOnce() { return { sent: 1, failed: 0 }; } }),
    createPullEngine: () => ({
      getPersistedCursor: () => "0",
      applyPage() { throw new Error("must not apply a failed pull"); },
    }),
  });

  try {
    const result = await runtime.runOnce();
    assert.deepEqual(result, {
      upload: { sent: 1, failed: 0 },
      pull: { applied: 0, conflicts: 0, duplicates: 0, errors: 1 },
    });
  } finally {
    runtime.close();
    sqliteConnection.close();
  }
});


test("continues initial device bootstrap across every available page within the per-cycle limit", async () => {
  const sqliteConnection = new Database(":memory:");
  const pulls = [];
  const applied = [];
  let cursor = "0";
  const pages = [
    { events: [{ eventId: "bootstrap-1", cursor: "3" }], nextCursor: "3", hasMore: true },
    { events: [{ eventId: "bootstrap-2", cursor: "6" }], nextCursor: "6", hasMore: true },
    { events: [{ eventId: "bootstrap-3", cursor: "9" }], nextCursor: "9", hasMore: false },
  ];
  const runtime = createSqliteBackupSyncRuntime({
    sqliteConnection,
    apiBaseUrl: "https://sync.example.test",
    tokenRegistry: { getAccessToken: () => "token", getAuthenticatedUserIds: () => [77] },
    encryptionContext: "test",
    modelsBySource: { neon: {} },
    intervalMs: 60000,
    maxPullPagesPerUser: 5,
    logger: { warn() {} },
    createTransport: () => ({
      async pullEvents(args) { pulls.push(args); return pages.shift(); },
      close() {},
    }),
    createWorker: () => ({ async runOnce() { return { status: "idle" }; } }),
    createPullEngine: () => ({
      getPersistedCursor: () => cursor,
      applyPage(page) {
        applied.push(page);
        cursor = page.nextCursor;
        return { applied: page.events.length, conflicts: 0, duplicates: 0 };
      },
    }),
  });
  try {
    const result = await runtime.runOnce();
    assert.deepEqual(pulls.map((item) => item.cursor), ["0", "3", "6"]);
    assert.equal(applied.length, 3);
    assert.equal(result.pull.applied, 3);
    assert.equal(result.pull.errors, 0);
  } finally {
    runtime.close();
    sqliteConnection.close();
  }
});

test("stops a bootstrap cycle at its configured page limit and resumes from persisted cursor next cycle", async () => {
  const sqliteConnection = new Database(":memory:");
  const pulls = [];
  let cursor = "0";
  const runtime = createSqliteBackupSyncRuntime({
    sqliteConnection,
    apiBaseUrl: "https://sync.example.test",
    tokenRegistry: { getAccessToken: () => "token", getAuthenticatedUserIds: () => [88] },
    encryptionContext: "test",
    modelsBySource: { neon: {} },
    intervalMs: 60000,
    maxPullPagesPerUser: 2,
    logger: { warn() {} },
    createTransport: () => ({
      async pullEvents(args) {
        pulls.push(args.cursor);
        const next = String(Number(args.cursor) + 1);
        return { events: [{ eventId: "event-" + next, cursor: next }], nextCursor: next, hasMore: true };
      },
      close() {},
    }),
    createWorker: () => ({ async runOnce() { return { status: "idle" }; } }),
    createPullEngine: () => ({
      getPersistedCursor: () => cursor,
      applyPage(page) { cursor = page.nextCursor; return { applied: 1, conflicts: 0, duplicates: 0 }; },
    }),
  });
  try {
    await runtime.runOnce();
    assert.deepEqual(pulls, ["0", "1"]);
    assert.equal(cursor, "2");
    pulls.length = 0;
    await runtime.runOnce();
    assert.deepEqual(pulls, ["2", "3"]);
  } finally {
    runtime.close();
    sqliteConnection.close();
  }
});
