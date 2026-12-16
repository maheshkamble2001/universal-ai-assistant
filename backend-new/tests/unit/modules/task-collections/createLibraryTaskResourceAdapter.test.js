import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryTaskResourceAdapter } from "../../../../src/modules/task-collections/application/createLibraryTaskResourceAdapter.js";

test("executes only explicitly registered library operations", async () => {
  const calls = [];
  const adapter = createLibraryTaskResourceAdapter({
    resourceKey: "date-fns",
    operations: {
      FORMAT_DATE: async (input) => { calls.push(input); return { formatted: "2026-12-16" }; },
    },
  });
  assert.deepEqual(adapter.capabilities, ["FORMAT_DATE"]);
  assert.deepEqual(await adapter.execute({ operation: "FORMAT_DATE", input: { date: "2026-12-16" } }), { formatted: "2026-12-16" });
  assert.deepEqual(calls, [{ date: "2026-12-16" }]);
});

test("rejects unregistered operations and invalid operation input", async () => {
  const adapter = createLibraryTaskResourceAdapter({ resourceKey: "date-fns", operations: { FORMAT_DATE: async () => "ok" } });
  await assert.rejects(adapter.execute({ operation: "DELETE_FILES", input: {} }), error => error.code === "LIBRARY_OPERATION_NOT_ALLOWED");
  await assert.rejects(adapter.execute({ operation: "FORMAT_DATE", input: [] }), error => error.code === "LIBRARY_RESOURCE_INPUT_INVALID");
});

test("requires valid library key and server-registered handlers", () => {
  assert.throws(() => createLibraryTaskResourceAdapter({ resourceKey: "../unsafe", operations: { RUN: async () => null } }));
  assert.throws(() => createLibraryTaskResourceAdapter({ resourceKey: "safe", operations: {} }));
  assert.throws(() => createLibraryTaskResourceAdapter({ resourceKey: "safe", operations: { RUN: "not-a-function" } }));
});
