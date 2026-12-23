import test from "node:test";
import assert from "node:assert/strict";
import { createGracefulShutdown } from "./createGracefulShutdown.js";

function createLogger() {
  const entries = [];
  return {
    entries,
    info: (event, details) => entries.push({ level: "info", event, details }),
    warn: (event, details) => entries.push({ level: "warn", event, details }),
    error: (event, details) => entries.push({ level: "error", event, details }),
  };
}

test("closes HTTP server before infrastructure resources", async () => {
  const events = [];
  const server = {
    close(callback) {
      events.push("server.close");
      queueMicrotask(() => callback());
    },
    closeIdleConnections() {
      events.push("server.closeIdleConnections");
    },
  };
  const shutdown = createGracefulShutdown({
    server,
    logger: createLogger(),
    resources: [{ name: "database", close: async () => events.push("database.close") }],
  });

  const result = await shutdown("SIGTERM");

  assert.equal(result.failed, false);
  assert.equal(result.timedOut, false);
  assert.deepEqual(events, ["server.close", "server.closeIdleConnections", "database.close"]);
});

test("forces remaining HTTP connections closed after the timeout", async () => {
  const events = [];
  const server = {
    close() {
      events.push("server.close");
    },
    closeAllConnections() {
      events.push("server.closeAllConnections");
    },
  };
  const logger = createLogger();
  const shutdown = createGracefulShutdown({
    server,
    logger,
    timeoutMs: 5,
    resources: [{ name: "redis", close: async () => events.push("redis.close") }],
  });

  const result = await shutdown("SIGINT");

  assert.equal(result.timedOut, true);
  assert.equal(result.failed, true);
  assert.deepEqual(events, ["server.close", "server.closeAllConnections", "redis.close"]);
  assert.ok(logger.entries.some((entry) => entry.event === "server.shutdown.timeout"));
});

test("continues closing other resources when one resource fails", async () => {
  const events = [];
  const server = { close(callback) { queueMicrotask(() => callback()); } };
  const logger = createLogger();
  const shutdown = createGracefulShutdown({
    server,
    logger,
    resources: [
      { name: "database", close: async () => { events.push("database.close"); throw new Error("database close failed"); } },
      { name: "redis", close: async () => events.push("redis.close") },
    ],
  });

  const result = await shutdown("SIGTERM");

  assert.equal(result.failed, true);
  assert.deepEqual(result.failedResources, ["database"]);
  assert.deepEqual(events, ["database.close", "redis.close"]);
  assert.ok(logger.entries.some((entry) => entry.event === "infrastructure.shutdown.resource_failed" && entry.details.resource === "database"));
});

test("runs shutdown only once when multiple signals arrive", async () => {
  let closeCalls = 0;
  let resourceCloseCalls = 0;
  const server = { close(callback) { closeCalls += 1; queueMicrotask(() => callback()); } };
  const shutdown = createGracefulShutdown({
    server,
    resources: [{ name: "database", close: async () => { resourceCloseCalls += 1; } }],
  });

  const first = shutdown("SIGINT");
  const second = shutdown("SIGTERM");
  assert.equal(first, second);
  await Promise.all([first, second]);
  assert.equal(closeCalls, 1);
  assert.equal(resourceCloseCalls, 1);
});

test("validates the HTTP server dependency", () => {
  assert.throws(() => createGracefulShutdown({ server: null }), /valid HTTP server/);
});


test("treats an HTTP server that is already stopped as a successful close", async () => {
  let closeCalls = 0;
  const logger = createLogger();
  const server = {
    listening: false,
    close() {
      closeCalls += 1;
    },
  };
  const shutdown = createGracefulShutdown({
    server,
    logger,
    resources: [{ name: "database", close: async () => {} }],
  });

  const result = await shutdown("SIGINT");

  assert.equal(closeCalls, 0);
  assert.equal(result.failed, false);
  assert.equal(result.timedOut, false);
  assert.ok(logger.entries.some((entry) => entry.event === "server.shutdown.http_server_already_closed"));
});

test("treats ERR_SERVER_NOT_RUNNING from close callback as already closed", async () => {
  const logger = createLogger();
  const server = {
    close(callback) {
      const error = new Error("Server is not running.");
      error.code = "ERR_SERVER_NOT_RUNNING";
      queueMicrotask(() => callback(error));
    },
  };
  const shutdown = createGracefulShutdown({ server, logger });

  const result = await shutdown("SIGTERM");

  assert.equal(result.failed, false);
  assert.equal(result.timedOut, false);
  assert.ok(logger.entries.some((entry) => entry.event === "server.shutdown.http_server_already_closed"));
});
