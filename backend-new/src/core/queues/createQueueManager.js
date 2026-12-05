import Redis from "ioredis";
import { Queue } from "bullmq";

const QUEUE_NAMES = Object.freeze({
  exports: "uaa:exports",
  heavyTasks: "uaa:heavy-tasks",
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
