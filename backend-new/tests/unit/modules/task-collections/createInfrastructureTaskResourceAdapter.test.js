import test from "node:test";
import assert from "node:assert/strict";
import { createInfrastructureTaskResourceAdapter } from "../../../../src/modules/task-collections/application/createInfrastructureTaskResourceAdapter.js";

function fakeOS() {
  return {
    platform: () => "linux",
    arch: () => "x64",
    cpus: () => [{}, {}],
    loadavg: () => [0.25, 0.5, 0.75],
    totalmem: () => 1000,
    freemem: () => 400,
  };
}

test("returns host CPU and memory metrics without exposing host identity", async () => {
  const adapter = createInfrastructureTaskResourceAdapter({ operatingSystem: fakeOS() });
  const result = await adapter.execute({ operation: "GET_HOST_METRICS" });
  assert.deepEqual(result, {
    platform: "linux",
    architecture: "x64",
    cpuCount: 2,
    loadAverage: [0.25, 0.5, 0.75],
    totalMemoryBytes: 1000,
    freeMemoryBytes: 400,
    usedMemoryBytes: 600,
    memoryUsagePercent: 60,
  });
  assert.equal("hostname" in result, false);
});

test("returns process runtime, uptime and memory metrics", async () => {
  const adapter = createInfrastructureTaskResourceAdapter({
    operatingSystem: fakeOS(),
    runtimeProcess: {
      version: "v20.9.0",
      uptime: () => 12.345,
      memoryUsage: () => ({ rss: 100, heapTotal: 80, heapUsed: 50, external: 10, arrayBuffers: 5 }),
    },
  });
  const result = await adapter.execute({ operation: "GET_PROCESS_INFO" });
  assert.equal(result.runtime, "node");
  assert.equal(result.nodeVersion, "v20.9.0");
  assert.equal(result.processUptimeSeconds, 12.35);
  assert.equal(result.processMemoryBytes.heapUsed, 50);
});

test("rejects unsupported Infrastructure operations", async () => {
  const adapter = createInfrastructureTaskResourceAdapter({ operatingSystem: fakeOS() });
  await assert.rejects(adapter.execute({ operation: "RUN_COMMAND" }), error => error.code === "INFRASTRUCTURE_OPERATION_NOT_ALLOWED");
});
