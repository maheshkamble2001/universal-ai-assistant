import Redis from "ioredis";
import { Worker } from "bullmq";

const QUEUE_NAMES = Object.freeze({
  exports: "uaa:exports",
  heavyTasks: "uaa:heavy-tasks",
  providerHealth: "uaa:provider-health",
});

function csvCell(value) {
  const text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function exportProcessor(job) {
  const records = Array.isArray(job.data?.records) ? job.data.records : [];
  if (records.length > 10000) throw new Error("Export is limited to 10000 records per job.");
  if (job.name === "json-export") {
    return { format: "json", content: JSON.stringify(records), recordCount: records.length, completedAt: new Date().toISOString() };
  }
  if (job.name === "csv-export") {
    const columns = Array.isArray(job.data?.columns) ? job.data.columns.filter((column) => typeof column === "string" && column.length <= 100) : [...new Set(records.flatMap((record) => Object.keys(record || {})))];
    if (columns.length > 100) throw new Error("CSV export is limited to 100 columns.");
    const lines = [columns.map(csvCell).join(","), ...records.map((record) => columns.map((column) => csvCell(record?.[column])).join(","))];
    return { format: "csv", content: lines.join("\r\n"), recordCount: records.length, columns, completedAt: new Date().toISOString() };
  }
  throw new Error(`Unsupported export job type: ${job.name}`);
}

function heavyTaskProcessor(job) {
  if (job.name === "aggregate-counts") {
    const records = Array.isArray(job.data?.records) ? job.data.records : [];
    if (records.length > 50000) throw new Error("Aggregation is limited to 50000 records per job.");
    const field = typeof job.data?.field === "string" ? job.data.field : null;
    if (!field) throw new Error("Aggregation requires a field name.");
    const counts = {};
    for (const record of records) {
      const key = String(record?.[field] ?? "null").slice(0, 200);
      counts[key] = (counts[key] || 0) + 1;
    }
    return { operation: "aggregate-counts", field, total: records.length, counts, completedAt: new Date().toISOString() };
  }
  throw new Error(`Unsupported heavy task type: ${job.name}`);
}

export function createQueueWorkerManager({ redisUrl, logger = console, concurrency = 3 } = {}) {
  if (!redisUrl) return null;
  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null, enableReadyCheck: false, retryStrategy: (attempt) => Math.min(attempt * 250, 3000) });
  const processors = { exports: exportProcessor, heavyTasks: heavyTaskProcessor, providerHealth: null };
  const safeConcurrency = Math.max(1, Math.min(Number(concurrency) || 3, 10));
  const workers = Object.fromEntries(Object.entries(QUEUE_NAMES).map(([key, name]) => {
    const worker = new Worker(name, (job) => {
      const processor = processors[key];
      if (typeof processor !== "function") throw new Error(`Queue processor is not registered: ${key}`);
      return processor(job);
    }, { connection, concurrency: key === "providerHealth" ? 1 : safeConcurrency });
    worker.on("completed", (job) => logger.info?.("queue.job.completed", { queue: key, jobId: job.id, name: job.name }));
    worker.on("failed", (job, error) => logger.warn?.("queue.job.failed", { queue: key, jobId: job?.id, name: job?.name, message: error.message }));
    worker.on("error", (error) => logger.error?.("queue.worker.error", { queue: key, message: error.message }));
    return [key, worker];
  }));
  let closed = false;
  return Object.freeze({
    registerProcessor(key, processor) {
      if (closed) throw new Error("Queue worker manager is closed.");
      if (!Object.hasOwn(QUEUE_NAMES, key)) throw new TypeError(`Unknown queue: ${key}`);
      if (typeof processor !== "function") throw new TypeError("A queue processor function is required.");
      processors[key] = processor;
      return true;
    },
    async getHealth() {
      const entries = await Promise.all(Object.entries(workers).map(async ([key, worker]) => [key, {
        name: QUEUE_NAMES[key], running: worker.isRunning(), closing: worker.closing,
        concurrency: worker.opts.concurrency, paused: await worker.isPaused(),
        processorRegistered: typeof processors[key] === "function",
      }]));
      return { status: Object.values(workers).every((worker) => worker.isRunning()) ? "CONNECTED" : "DEGRADED", workers: Object.fromEntries(entries), checkedAt: new Date().toISOString() };
    },
    async close() {
      if (closed) return;
      closed = true;
      await Promise.all(Object.values(workers).map((worker) => worker.close()));
      if (connection.status !== "end") await connection.quit();
    },
  });
}
