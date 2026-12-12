import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { Op, UniqueConstraintError } from "sequelize";

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function encryptPayload(value, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(stableJson(value), "utf8"), cipher.final()]);
  return {
    payload_ciphertext: ciphertext.toString("base64"),
    payload_iv: iv.toString("base64"),
    payload_auth_tag: cipher.getAuthTag().toString("base64"),
  };
}


function decryptPayload(row, key) {
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(row.payload_iv, "base64"));
  decipher.setAuthTag(Buffer.from(row.payload_auth_tag, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(row.payload_ciphertext, "base64")),
    decipher.final(),
  ]);
  return JSON.parse(plaintext.toString("utf8"));
}

function requiredString(value, field, max = 160) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw Object.assign(new Error(`Invalid ${field}.`), { code: "SQLITE_SYNC_VALIDATION_FAILED", statusCode: 400 });
  }
  return value.trim();
}

export function createSqliteSyncService({ models, encryptionKey, allowedTables, now = () => new Date() } = {}) {
  const SyncDevice = models?.SyncDevice;
  const SyncEvent = models?.SyncEvent;
  const tableAllowlist = new Map(Object.entries(allowedTables || {}).map(([source, tables]) => [
    source,
    new Set(Array.isArray(tables) ? tables : []),
  ]));
  if (!SyncDevice || !SyncEvent) {
    throw new TypeError("Sync models and a configured encryption key are required.");
  }
  // loadConfig() supplies the canonical 32-byte AES-256 key as a Buffer.
  // Keep string support for isolated tests/legacy callers, but never stringify a Buffer.
  let dataKey;
  if (Buffer.isBuffer(encryptionKey) && encryptionKey.length === 32) {
    dataKey = Buffer.from(encryptionKey);
  } else if (typeof encryptionKey === "string" && encryptionKey.length >= 16) {
    dataKey = createHash("sha256").update(encryptionKey, "utf8").digest();
  } else {
    throw new TypeError("Sync models and a valid 32-byte encryption key are required.");
  }

  async function registerDevice({ userId, deviceId, deviceName = null } = {}) {
    if (!Number.isSafeInteger(Number(userId)) || Number(userId) <= 0) {
      throw Object.assign(new Error("Authenticated user is required."), { code: "SQLITE_SYNC_AUTH_REQUIRED", statusCode: 401 });
    }
    const id = requiredString(deviceId, "deviceId", 128);
    const timestamp = now().toISOString();
    let device;
    try {
      [device] = await SyncDevice.findOrCreate({
        where: { device_id: id },
        defaults: {
          device_id: id,
          user_id: Number(userId),
          device_name: typeof deviceName === "string" ? deviceName.trim().slice(0, 100) || null : null,
          status: "ACTIVE",
          registered_at: timestamp,
          last_seen_at: timestamp,
          revoked_at: null,
        },
      });
    } catch (error) {
      if (!(error instanceof UniqueConstraintError)) throw error;
      device = await SyncDevice.findOne({ where: { device_id: id } });
    }
    if (!device || Number(device.user_id) !== Number(userId)) {
      throw Object.assign(new Error("This device is already registered to another user."), { code: "SQLITE_SYNC_DEVICE_OWNERSHIP_CONFLICT", statusCode: 409 });
    }
    if (device.status !== "ACTIVE") {
      throw Object.assign(new Error("This device has been revoked."), { code: "SQLITE_SYNC_DEVICE_REVOKED", statusCode: 403 });
    }
    await device.update({ last_seen_at: timestamp });
    return { deviceId: id, status: device.status, registeredAt: device.registered_at };
  }

  async function receiveBatch({ userId, deviceId, events } = {}) {
    const id = requiredString(deviceId, "deviceId", 128);
    if (!Number.isSafeInteger(Number(userId)) || Number(userId) <= 0) {
      throw Object.assign(new Error("Authenticated user is required."), { code: "SQLITE_SYNC_AUTH_REQUIRED", statusCode: 401 });
    }
    if (!Array.isArray(events) || events.length < 1 || events.length > 100) {
      throw Object.assign(new Error("A batch must contain between 1 and 100 events."), { code: "SQLITE_SYNC_BATCH_INVALID", statusCode: 400 });
    }
    const device = await SyncDevice.findOne({ where: { device_id: id, user_id: Number(userId), status: "ACTIVE" } });
    if (!device) {
      throw Object.assign(new Error("Register this device before uploading sync events."), { code: "SQLITE_SYNC_DEVICE_NOT_REGISTERED", statusCode: 403 });
    }

    const acceptedEventIds = [];
    const conflicts = [];
    const timestamp = now().toISOString();
    for (const event of events) {
      try {
        const eventId = requiredString(event?.eventId, "eventId", 128);
        const sourceDatabase = requiredString(event?.sourceDatabase, "sourceDatabase", 80);
        const tableName = requiredString(event?.tableName, "tableName", 120);
        const operation = requiredString(event?.operation, "operation", 10).toUpperCase();
        if (!tableAllowlist.get(sourceDatabase)?.has(tableName)) {
          throw Object.assign(new Error("The requested source database/table is not registered for synchronization."), { code: "SQLITE_SYNC_VALIDATION_FAILED", statusCode: 400 });
        }
        if (!["INSERT", "UPDATE", "UPSERT", "DELETE"].includes(operation)) {
          throw Object.assign(new Error("Unsupported sync operation."), { code: "SQLITE_SYNC_VALIDATION_FAILED", statusCode: 400 });
        }
        if (!event?.primaryKey || typeof event.primaryKey !== "object" || Array.isArray(event.primaryKey)) {
          throw Object.assign(new Error("A primary key object is required."), { code: "SQLITE_SYNC_VALIDATION_FAILED", statusCode: 400 });
        }
        const protectedPayload = { primaryKey: event.primaryKey, record: event.record ?? null };
        const serialized = stableJson(protectedPayload);
        const payloadHash = createHash("sha256").update(serialized).digest("hex");
        const existing = await SyncEvent.findOne({ where: { device_id: id, event_id: eventId } });
        if (existing) {
          if (existing.payload_hash === payloadHash) acceptedEventIds.push(eventId);
          else conflicts.push({ eventId, reason: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH" });
          continue;
        }
        const encrypted = encryptPayload(protectedPayload, dataKey);
        try {
          await SyncEvent.create({
            event_id: eventId,
            device_id: id,
            user_id: Number(userId),
            source_database: sourceDatabase,
            table_name: tableName,
            operation,
            // Record keys and row contents are protected together in the ciphertext.
            primary_key_json: JSON.stringify({ protected: true }),
            ...encrypted,
            payload_hash: payloadHash,
            event_created_at: typeof event.createdAt === "string" ? event.createdAt.slice(0, 40) : timestamp,
            received_at: timestamp,
            status: "RECEIVED",
          });
          acceptedEventIds.push(eventId);
        } catch (error) {
          if (!(error instanceof UniqueConstraintError)) throw error;
          const raced = await SyncEvent.findOne({ where: { device_id: id, event_id: eventId } });
          if (raced?.payload_hash === payloadHash) acceptedEventIds.push(eventId);
          else conflicts.push({ eventId, reason: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH" });
        }
      } catch (error) {
        if (error?.code === "SQLITE_SYNC_VALIDATION_FAILED") {
          conflicts.push({ eventId: typeof event?.eventId === "string" ? event.eventId : "unknown", reason: error.code });
          continue;
        }
        throw error;
      }
    }
    await device.update({ last_seen_at: timestamp });
    return { acceptedEventIds, conflicts, receivedAt: timestamp };
  }


  async function pullEvents({ userId, deviceId, cursor = "0", limit = 50 } = {}) {
    if (!Number.isSafeInteger(Number(userId)) || Number(userId) <= 0) {
      throw Object.assign(new Error("Authenticated user is required."), { code: "SQLITE_SYNC_AUTH_REQUIRED", statusCode: 401 });
    }
    const id = requiredString(deviceId, "deviceId", 128);
    const cursorValue = cursor === null || cursor === undefined || cursor === "" ? 0 : Number(cursor);
    const pageSize = Number(limit);
    if (!Number.isSafeInteger(cursorValue) || cursorValue < 0) {
      throw Object.assign(new Error("Invalid sync cursor."), { code: "SQLITE_SYNC_CURSOR_INVALID", statusCode: 400 });
    }
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      throw Object.assign(new Error("Pull limit must be between 1 and 100."), { code: "SQLITE_SYNC_LIMIT_INVALID", statusCode: 400 });
    }
    const device = await SyncDevice.findOne({ where: { device_id: id, user_id: Number(userId), status: "ACTIVE" } });
    if (!device) {
      throw Object.assign(new Error("Register this device before pulling sync events."), { code: "SQLITE_SYNC_DEVICE_NOT_REGISTERED", statusCode: 403 });
    }
    const rows = await SyncEvent.findAll({
      where: {
        user_id: Number(userId),
        status: "RECEIVED",
        device_id: { [Op.ne]: id },
        id: { [Op.gt]: cursorValue },
      },
      order: [["id", "ASC"]],
      limit: pageSize + 1,
    });
    const hasMore = rows.length > pageSize;
    const page = rows.slice(0, pageSize);
    const events = page.map((row) => {
      const payload = decryptPayload(row, dataKey);
      return {
        cursor: String(row.id),
        eventId: row.event_id,
        sourceDatabase: row.source_database,
        tableName: row.table_name,
        operation: row.operation,
        createdAt: row.event_created_at,
        payloadHash: row.payload_hash,
        primaryKey: payload.primaryKey,
        record: payload.record,
      };
    });
    const lastCursor = events.length ? events[events.length - 1].cursor : String(cursorValue);
    await device.update({ last_seen_at: now().toISOString() });
    return { events, nextCursor: lastCursor, hasMore };
  }

  return Object.freeze({ registerDevice, receiveBatch, pullEvents });
}
