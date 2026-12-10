import Redis from "ioredis";
import { Queue } from "bullmq";

const QUEUE_NAMES = Object.freeze({
  exports: "uaa:exports",
  heavyTasks: "uaa:heavy-tasks",
  providerHealth: "uaa:provider-health",
});

export function createQueueManager({ redisUrl, logger = console } = {}) {
  if (!redisUrl) return null;
  const connection = new Redis(redisUrl, {
    lazyConnect: false,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy: (attempt) => Math.min(attempt * 250, 3000),
  });
  connection.on("error", (error) => logger.warn?.("queues.redis.error", { message: error.message }));
  const queues = Object.fromEntries(
    Object.entries(QUEUE_NAMES).map(([key, name]) => [
      key,
      new Queue(name, { connection, defaultJobOptions: { removeOnComplete: 100, removeOnFail: 250 } }),
    ]),
  );
  let closed = false;
  return Object.freeze({
    async enqueueExport({ format, records, columns, requestedBy } = {}) {
      if (!["json", "csv"].includes(format)) throw new TypeError("Export format must be json or csv.");
      if (!Array.isArray(records) || records.length > 10000) throw new RangeError("Export requires at most 10000 records.");
      const jobName = format === "csv" ? "csv-export" : "json-export";
      return queues.exports.add(jobName, { records, columns, requestedBy }, { attempts: 2, backoff: { type: "exponential", delay: 1000 } });
    },
    async enqueueHeavyTask({ operation, records, field, requestedBy } = {}) {
      if (operation !== "aggregate-counts") throw new TypeError("Unsupported heavy task operation.");
      if (!Array.isArray(records) || records.length > 50000) throw new RangeError("Aggregation requires at most 50000 records.");
      if (typeof field !== "string" || !field.trim() || field.length > 100) throw new TypeError("A valid aggregation field is required.");
      return queues.heavyTasks.add(operation, { records, field, requestedBy }, { attempts: 2, backoff: { type: "exponential", delay: 1500 } });
    },
    async scheduleProviderHealthChecks({ intervalMs = 15 * 60 * 1000 } = {}) {
      const interval = Number(intervalMs);
      if (!Number.isSafeInteger(interval) || interval < 60 * 1000 || interval > 24 * 60 * 60 * 1000) {
        throw new RangeError("Provider health check interval must be between 1 minute and 24 hours.");
      }
      return queues.providerHealth.add("provider-health-check", {}, {
        jobId: "provider-health-monitor",
        repeat: { every: interval },
        removeOnComplete: 100,
        removeOnFail: 250,
      });
    },
    async getProviderHealthExecutionStatus() {
      const queue = queues.providerHealth;
      const [repeatableJobs, jobs] = await Promise.all([
        queue.getRepeatableJobs(),
        queue.getJobs(["active", "completed", "failed", "delayed", "waiting"], 0, 49, true),
      ]);
      const scheduled = repeatableJobs.find((item) => item.name === "provider-health-check") || null;
      const active = jobs.filter((job) => job.name === "provider-health-check" && job.processedOn && !job.finishedOn)
        .sort((a, b) => (b.processedOn || 0) - (a.processedOn || 0))[0] || null;
      const finished = jobs.filter((job) => job.name === "provider-health-check" && job.finishedOn)
        .sort((a, b) => (b.finishedOn || 0) - (a.finishedOn || 0))[0] || null;
      const result = finished?.returnvalue && typeof finished.returnvalue === "object" ? finished.returnvalue : {};
      return {
        enabled: Boolean(scheduled),
        nextRunAt: scheduled?.next ? new Date(Number(scheduled.next)).toISOString() : null,
        activeRun: active ? { startedAt: active.processedOn ? new Date(active.processedOn).toISOString() : null } : null,
        lastRun: finished ? {
          status: await finished.getState(),
          startedAt: finished.processedOn ? new Date(finished.processedOn).toISOString() : null,
          finishedAt: new Date(finished.finishedOn).toISOString(),
          tested: Number(result.tested) || 0,
          succeeded: Number(result.succeeded) || 0,
          failed: Number(result.failed) || 0,
          skipped: Number(result.skipped) || 0,
        } : null,
      };
    },
    async getRecentJobs(limit = 20) {
      const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 50));
      const states = ["active", "waiting", "delayed", "failed", "completed"];
      const entries = await Promise.all(Object.entries(queues).map(async ([queueKey, queue]) => {
        const jobs = await queue.getJobs(states, 0, safeLimit - 1, true);
        return jobs.map(async (job) => ({
          id: String(job.id), queue: queueKey, name: job.name, state: await job.getState(),
          progress: typeof job.progress === "number" ? job.progress : null,
          attemptsMade: job.attemptsMade, timestamp: job.timestamp,
          processedOn: job.processedOn || null, finishedOn: job.finishedOn || null,
          failedReason: job.failedReason || null,
        }));
      }));
      return (await Promise.all(entries.flat())).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, safeLimit);
    },
    async getHealth() {
      const entries = await Promise.all(Object.entries(queues).map(async ([key, queue]) => {
        const counts = await queue.getJobCounts("wait", "active", "delayed", "failed", "completed", "paused");
        return [key, { name: QUEUE_NAMES[key], counts }];
      }));
      return { status: connection.status === "ready" ? "CONNECTED" : "DEGRADED", queues: Object.fromEntries(entries), checkedAt: new Date().toISOString() };
    },
    async close() {
      if (closed) return;
      closed = true;
      await Promise.all(Object.values(queues).map((queue) => queue.close()));
      if (connection.status !== "end") await connection.quit();
    },
  });
}
