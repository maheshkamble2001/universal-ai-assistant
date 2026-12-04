import { isSupportedDatabaseType } from "../domain/databaseTypes.js";

const CONNECTION_STATUSES = Object.freeze({
  REGISTERED: "REGISTERED",
  CONNECTING: "CONNECTING",
  CONNECTED: "CONNECTED",
  DISCONNECTED: "DISCONNECTED",
  CLOSING: "CLOSING",
  DISABLED: "DISABLED",
});

function publicConnection(connection) {
  return {
    id: connection.id,
    name: connection.name,
    type: connection.type,
    role: connection.role,
    status: connection.status,
    enabled: connection.enabled,
    lastConnectedAt: connection.lastConnectedAt,
    lastCheckedAt: connection.lastCheckedAt,
    lastErrorCode: connection.lastErrorCode,
  };
}

/**
 * In-memory connection lifecycle manager.
 *
 * Persistence/encryption and provider-specific adapters are deliberately injected
 * and will be added in later steps. The manager never exposes connection config.
 * An adapter must implement connect() and close(); healthCheck() is optional.
 */
export class DatabaseConnectionManager {
  #adapterFactories = new Map();
  #connections = new Map();

  registerAdapter(type, factory) {
    const normalizedType = String(type || "").trim().toLowerCase();
    if (!isSupportedDatabaseType(normalizedType)) {
      throw Object.assign(new Error("Unsupported database type."), {
        code: "DATABASE_TYPE_UNSUPPORTED",
      });
    }
    if (typeof factory !== "function") {
      throw new TypeError("Database adapter factory must be a function.");
    }
    if (this.#adapterFactories.has(normalizedType)) {
      throw Object.assign(new Error("A database adapter is already registered."), {
        code: "DATABASE_ADAPTER_ALREADY_REGISTERED",
      });
    }
    this.#adapterFactories.set(normalizedType, factory);
  }

  hasAdapter(type) {\n    return this.#adapterFactories.has(String(type || "").trim().toLowerCase());\n  }\n\n  addConnection(definition) {
    const id = String(definition?.id || "").trim();
    const name = String(definition?.name || "").trim();
    const type = String(definition?.type || "").trim().toLowerCase();
    const role = String(definition?.role || "application").trim().toLowerCase();

    if (!id || !name) {
      throw Object.assign(new Error("Connection id and name are required."), {
        code: "DATABASE_CONNECTION_IDENTITY_REQUIRED",
      });
    }
    if (!isSupportedDatabaseType(type)) {
      throw Object.assign(new Error("Unsupported database type."), {
        code: "DATABASE_TYPE_UNSUPPORTED",
      });
    }
    if (!["application", "replica", "backup"].includes(role)) {
      throw Object.assign(new Error("Invalid database connection role."), {
        code: "DATABASE_CONNECTION_ROLE_INVALID",
      });
    }
    if (this.#connections.has(id)) {
      throw Object.assign(new Error("A connection with this id already exists."), {
        code: "DATABASE_CONNECTION_ALREADY_EXISTS",
      });
    }

    const factory = this.#adapterFactories.get(type);
    if (!factory) {
      throw Object.assign(new Error(`No adapter is registered for database type: ${type}.`), {
        code: "DATABASE_ADAPTER_NOT_REGISTERED",
      });
    }

    const adapter = factory(definition.config || {});
    if (!adapter || typeof adapter.connect !== "function" || typeof adapter.close !== "function") {
      throw Object.assign(new Error("Database adapter must implement connect() and close()."), {
        code: "DATABASE_ADAPTER_CONTRACT_INVALID",
      });
    }

    const connection = {
      id,
      name,
      type,
      role,
      adapter,
      status: definition.enabled === false ? CONNECTION_STATUSES.DISABLED : CONNECTION_STATUSES.REGISTERED,
      enabled: definition.enabled !== false,
      lastConnectedAt: null,
      lastCheckedAt: null,
      lastErrorCode: null,
    };
    this.#connections.set(id, connection);
    return publicConnection(connection);
  }

  async connect(id) {
    const connection = this.#connections.get(String(id || "").trim());
    if (!connection) {
      throw Object.assign(new Error("Database connection was not found."), {
        code: "DATABASE_CONNECTION_NOT_FOUND",
      });
    }
    if (!connection.enabled) return publicConnection(connection);
    if (connection.status === CONNECTION_STATUSES.CONNECTED) return publicConnection(connection);

    connection.status = CONNECTION_STATUSES.CONNECTING;
    connection.lastCheckedAt = new Date().toISOString();
    connection.lastErrorCode = null;
    try {
      await connection.adapter.connect();
      connection.status = CONNECTION_STATUSES.CONNECTED;
      connection.lastConnectedAt = new Date().toISOString();
    } catch (error) {
      // Connection failures are recorded and returned; they do not crash startup
      // or change the state of any other registered database connection.
      connection.status = CONNECTION_STATUSES.DISCONNECTED;
      connection.lastErrorCode = error?.code || error?.original?.code || "DATABASE_CONNECTION_FAILED";
    }
    return publicConnection(connection);
  }

  async testConnection(id) {
    const connection = this.#connections.get(String(id || "").trim());
    if (!connection) {
      throw Object.assign(new Error("Database connection was not found."), {
        code: "DATABASE_CONNECTION_NOT_FOUND",
      });
    }
    if (typeof connection.adapter.healthCheck === "function") {
      connection.lastCheckedAt = new Date().toISOString();
      try {
        const result = await connection.adapter.healthCheck();
        connection.status = result?.status === "CONNECTED"
          ? CONNECTION_STATUSES.CONNECTED
          : CONNECTION_STATUSES.DISCONNECTED;
        connection.lastErrorCode = result?.errorCode || null;
        return { ...publicConnection(connection), health: result };
      } catch (error) {
        connection.status = CONNECTION_STATUSES.DISCONNECTED;
        connection.lastErrorCode = error?.code || "DATABASE_HEALTH_CHECK_FAILED";
        return publicConnection(connection);
      }
    }
    return this.connect(id);
  }

  getConnection(id) {
    const connection = this.#connections.get(String(id || "").trim());
    if (!connection) {
      throw Object.assign(new Error("Database connection was not found."), {
        code: "DATABASE_CONNECTION_NOT_FOUND",
      });
    }
    if (connection.status !== CONNECTION_STATUSES.CONNECTED) {
      throw Object.assign(new Error("Database connection is not available."), {
        code: "DATABASE_UNAVAILABLE",
        databaseId: connection.id,
      });
    }
    return connection.adapter;
  }

  listConnections() {
    return [...this.#connections.values()].map(publicConnection);
  }

  async disableConnection(id) {
    const connection = this.#connections.get(String(id || "").trim());
    if (!connection) {
      throw Object.assign(new Error("Database connection was not found."), {
        code: "DATABASE_CONNECTION_NOT_FOUND",
      });
    }
    connection.enabled = false;
    connection.status = CONNECTION_STATUSES.DISABLED;
    await Promise.resolve(connection.adapter.close()).catch(() => {});
    return publicConnection(connection);
  }

  async removeConnection(id) {
    const key = String(id || "").trim();
    const connection = this.#connections.get(key);
    if (!connection) return false;
    connection.status = CONNECTION_STATUSES.CLOSING;
    await connection.adapter.close();
    this.#connections.delete(key);
    return true;
  }

  async closeAll() {
    const entries = [...this.#connections.values()];
    const results = await Promise.allSettled(entries.map(async (connection) => {
      connection.status = CONNECTION_STATUSES.CLOSING;
      await connection.adapter.close();
      connection.status = CONNECTION_STATUSES.DISCONNECTED;
    }));
    return results.map((result, index) => ({
      id: entries[index].id,
      status: result.status,
      errorCode: result.status === "rejected"
        ? result.reason?.code || "DATABASE_CLOSE_FAILED"
        : null,
    }));
  }
}
