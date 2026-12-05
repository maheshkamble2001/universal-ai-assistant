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
