const DEFAULT_SHUTDOWN_TIMEOUT_MS = 30_000;

function log(logger, level, event, details) {
  if (typeof logger?.[level] === "function") logger[level](event, details);
}

export function createGracefulShutdown({
  server,
  resources = [],
  logger = console,
  timeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS,
} = {}) {
  if (!server || typeof server.close !== "function") {
    throw new TypeError("A valid HTTP server is required for graceful shutdown.");
  }
  if (!Array.isArray(resources)) throw new TypeError("Shutdown resources must be an array.");

  const safeTimeoutMs = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
    ? Math.floor(Number(timeoutMs))
    : DEFAULT_SHUTDOWN_TIMEOUT_MS;
  let shutdownPromise = null;

  return function shutdown(signal = "MANUAL") {
    if (shutdownPromise) return shutdownPromise;

    shutdownPromise = (async () => {
      log(logger, "info", "server.shutdown.started", { signal, timeoutMs: safeTimeoutMs });

      let timedOut = false;
      const serverCloseResult = await new Promise((resolve) => {
        let settled = false;
        let timeout;
        const finish = (result) => {
          if (settled) return;
          settled = true;
          if (timeout) clearTimeout(timeout);
          resolve(result);
        };

        timeout = setTimeout(() => {
          timedOut = true;
          log(logger, "warn", "server.shutdown.timeout", { signal, timeoutMs: safeTimeoutMs });
          try {
            if (typeof server.closeAllConnections === "function") {
              server.closeAllConnections();
              log(logger, "warn", "server.shutdown.connections_forced_closed", { signal });
            } else {
              log(logger, "warn", "server.shutdown.force_close_unavailable", { signal });
            }
          } catch (error) {
            log(logger, "error", "server.shutdown.force_close_failed", { message: error.message });
          }
          finish({ error: null, timedOut: true });
        }, safeTimeoutMs);

        try {
          if (server.listening === false) {
            finish({ error: null, timedOut: false, alreadyClosed: true });
            return;
          }

          server.close((error) => {
            if (error?.code === "ERR_SERVER_NOT_RUNNING") {
              finish({ error: null, timedOut: false, alreadyClosed: true });
              return;
            }
            finish({ error: error || null, timedOut: false });
          });
          server.closeIdleConnections?.();
        } catch (error) {
          if (error?.code === "ERR_SERVER_NOT_RUNNING") {
            finish({ error: null, timedOut: false, alreadyClosed: true });
            return;
          }
          finish({ error, timedOut: false });
        }
      });

      if (serverCloseResult.error) {
        log(logger, "error", "server.shutdown.failed", { message: serverCloseResult.error.message });
      } else if (!timedOut) {
        log(logger, "info", serverCloseResult.alreadyClosed
          ? "server.shutdown.http_server_already_closed"
          : "server.shutdown.http_server_closed", { signal });
      }

      const outcomes = await Promise.allSettled(resources.map(async (resource) => {
        if (!resource || typeof resource.close !== "function") {
          throw new TypeError("Every shutdown resource must provide a close function.");
        }
        await resource.close();
        return resource.name || "unnamed";
      }));

      const failedResources = [];
      outcomes.forEach((outcome, index) => {
        const name = resources[index]?.name || `resource-${index + 1}`;
        if (outcome.status === "fulfilled") {
          log(logger, "info", "infrastructure.shutdown.resource_closed", { resource: name });
        } else {
          failedResources.push(name);
          log(logger, "error", "infrastructure.shutdown.resource_failed", {
            resource: name,
            message: outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason),
          });
        }
      });

      // A forced close is reported as an unsuccessful graceful shutdown.
      const failed = Boolean(serverCloseResult.error) || timedOut || failedResources.length > 0;
      log(logger, failed ? "error" : "info", "server.shutdown.completed", {
        signal,
        timedOut,
        failed,
        failedResources,
      });
      return { signal, timedOut, failed, failedResources };
    })();

    return shutdownPromise;
  };
}
