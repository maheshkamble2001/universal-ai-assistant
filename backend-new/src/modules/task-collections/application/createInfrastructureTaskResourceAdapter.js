import os from "node:os";

function roundBytes(value) {
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

/**
 * Read-only host/process metrics. No host names, paths, secrets, or commands
 * are accepted from task configuration.
 */
export function createInfrastructureTaskResourceAdapter({ operatingSystem = os, runtimeProcess = process } = {}) {
  if (!operatingSystem || !runtimeProcess) throw new TypeError("Host metric providers are required.");
  return Object.freeze({
    resourceType: "INFRASTRUCTURE",
    resourceKey: "node-host",
    capabilities: Object.freeze(["GET_HOST_METRICS", "GET_PROCESS_INFO"]),
    async execute({ operation } = {}) {
      const action = String(operation || "").trim().toUpperCase();
      if (action === "GET_HOST_METRICS") {
        const cpus = operatingSystem.cpus();
        const totalMemoryBytes = roundBytes(operatingSystem.totalmem());
        const freeMemoryBytes = roundBytes(operatingSystem.freemem());
        return {
          platform: operatingSystem.platform(),
          architecture: operatingSystem.arch(),
          cpuCount: Array.isArray(cpus) ? cpus.length : null,
          loadAverage: operatingSystem.loadavg().map((value) => Number.isFinite(value) ? Number(value.toFixed(2)) : null),
          totalMemoryBytes,
          freeMemoryBytes,
          usedMemoryBytes: totalMemoryBytes === null || freeMemoryBytes === null ? null : Math.max(0, totalMemoryBytes - freeMemoryBytes),
          memoryUsagePercent: totalMemoryBytes > 0 && freeMemoryBytes !== null
            ? Number(((totalMemoryBytes - freeMemoryBytes) / totalMemoryBytes * 100).toFixed(2))
            : null,
        };
      }
      if (action === "GET_PROCESS_INFO") {
        const memory = runtimeProcess.memoryUsage();
        return {
          runtime: "node",
          nodeVersion: runtimeProcess.version,
          processUptimeSeconds: Number(runtimeProcess.uptime().toFixed(2)),
          processMemoryBytes: {
            rss: roundBytes(memory.rss),
            heapTotal: roundBytes(memory.heapTotal),
            heapUsed: roundBytes(memory.heapUsed),
            external: roundBytes(memory.external),
            arrayBuffers: roundBytes(memory.arrayBuffers),
          },
        };
      }
      throw Object.assign(new Error("This Infrastructure operation is not supported."), {
        code: "INFRASTRUCTURE_OPERATION_NOT_ALLOWED",
      });
    },
  });
}
