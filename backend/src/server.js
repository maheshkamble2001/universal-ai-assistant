
import "dotenv/config";

import "./config/database.js";
import "./config/initDatabase.js";
import { cleanupExpiredReadAdminNotifications, processPendingAdminNotificationDeliveries, runDueGroundingReports } from "./modules/admin/services/groundingReportService.js";
import "./modules/users/userModel.js";

import app from "./app/app.js";

// Run due grounding reports once at startup and then every minute.
let lastNotificationCleanupDate = "";
let groundingReportWorkerRunning = false;
const runScheduledGroundingReports = () => {
  if (groundingReportWorkerRunning) {
    console.warn("Skipping scheduled grounding report tick because the previous run is still active.");
    return;
  }
  groundingReportWorkerRunning = true;
  try {
    const completed = runDueGroundingReports();
    if (completed > 0) console.info(`Generated ${completed} scheduled grounding report(s).`);
    const delivery = processPendingAdminNotificationDeliveries();
    if (delivery.delivered > 0 || delivery.failed > 0) {
      console.info(`Notification delivery: ${delivery.delivered} delivered, ${delivery.failed} failed.`);
    }

    const todayUtc = new Date().toISOString().slice(0, 10);
    if (todayUtc !== lastNotificationCleanupDate) {
      const cleanup = cleanupExpiredReadAdminNotifications();
      lastNotificationCleanupDate = todayUtc;
      if (cleanup.deleted > 0) {
        console.info(`Cleaned up ${cleanup.deleted} expired read notification(s) (retention: ${cleanup.retentionDays} days).`);
      }
    }
  } catch (error) {
    console.error("Scheduled grounding report worker failed:", error);
  } finally {
    groundingReportWorkerRunning = false;
  }
};
runScheduledGroundingReports();
const groundingReportTimer = setInterval(runScheduledGroundingReports, 60 * 1000);
groundingReportTimer.unref?.();

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

let shutdownStarted = false;
const shutdown = (signal) => {
  if (shutdownStarted) return;
  shutdownStarted = true;
  console.info(`Received ${signal}; stopping scheduled workers and closing the HTTP server.`);
  clearInterval(groundingReportTimer);
  server.close((error) => {
    if (error) {
      console.error("HTTP server shutdown failed:", error);
      process.exitCode = 1;
    }
  });
};

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
