export function createReadinessSnapshot(databaseStatuses = []) {
  const databases = Array.isArray(databaseStatuses) ? databaseStatuses : [];
  const requiredDatabases = databases.filter((database) =>
    database?.role === "application" && database.enabled !== false
  );
  const disconnected = requiredDatabases.filter((database) => database.status !== "CONNECTED");
  const configured = requiredDatabases.length > 0;
  const ready = configured && disconnected.length === 0;

  return {
    status: ready ? "ready" : "degraded",
    ready,
    dependencies: {
      database: {
        status: !configured ? "not_configured" : disconnected.length ? "disconnected" : "connected",
        required: true,
        connections: requiredDatabases.map((database) => ({
          id: database.id,
          status: database.status,
          errorCode: database.lastErrorCode || null,
        })),
        ...(disconnected.length
          ? { unavailable: disconnected.map((database) => database.id) }
          : {}),
      },
    },
    checkedAt: new Date().toISOString(),
  };
}
