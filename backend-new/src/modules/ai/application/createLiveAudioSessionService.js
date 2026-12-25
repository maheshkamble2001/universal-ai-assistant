import { randomUUID } from "node:crypto";

const SESSION_TTL_MS = 10 * 60 * 1000;
const MAX_SESSIONS_PER_USER = 2;
const MAX_BUFFERED_EVENTS = 40;

function createSessionError(message, code, statusCode) {
  return Object.assign(new Error(message), { code, statusCode });
}

function serializeEvent(value) {
  try { return JSON.parse(JSON.stringify(value ?? null)); }
  catch { return { message: "A realtime event could not be serialized." }; }
}

export function createLiveAudioSessionService({
  mainAIService,
  now = () => Date.now(),
  idFactory = randomUUID,
} = {}) {
  if (!mainAIService || typeof mainAIService.connectLiveAudioConversation !== "function" ||
      typeof mainAIService.connectLiveAudioTranscription !== "function") {
    throw new TypeError("Main AI Live Audio methods are required.");
  }

  const sessions = new Map();

  async function closeRecord(record) {
    if (record.closed) return;
    record.closed = true;
    record.push("closed", { reason: "SESSION_CLOSED" });
    try { await record.session?.close?.(); } finally {
      record.listeners.clear();
      sessions.delete(record.id);
    }
  }

  async function pruneExpired() {
    const cutoff = now() - SESSION_TTL_MS;
    for (const record of sessions.values()) {
      if (record.createdAt <= cutoff) await closeRecord(record);
    }
  }

  function ownedRecord(userId, sessionId) {
    const record = sessions.get(sessionId);
    if (!record || String(record.userId) !== String(userId)) {
      throw createSessionError("Live audio session was not found.", "LIVE_AUDIO_SESSION_NOT_FOUND", 404);
    }
    if (record.closed) throw createSessionError("Live audio session is closed.", "LIVE_AUDIO_SESSION_CLOSED", 409);
    if (now() - record.createdAt > SESSION_TTL_MS) {
      void closeRecord(record);
      throw createSessionError("Live audio session has expired.", "LIVE_AUDIO_SESSION_EXPIRED", 410);
    }
    return record;
  }

  async function create({ userId, mode = "conversation" } = {}) {
    if (userId === undefined || userId === null || userId === "") {
      throw createSessionError("Authenticated user is required.", "LIVE_AUDIO_AUTH_REQUIRED", 401);
    }
    if (!["conversation", "transcription"].includes(mode)) {
      throw createSessionError("Live audio mode is not supported.", "LIVE_AUDIO_MODE_INVALID", 400);
    }
    await pruneExpired();
    const userSessions = [...sessions.values()].filter((item) => String(item.userId) === String(userId) && !item.closed);
    if (userSessions.length >= MAX_SESSIONS_PER_USER) {
      throw createSessionError("Close an existing Live Audio session before starting another.", "LIVE_AUDIO_SESSION_LIMIT", 429);
    }

    const id = idFactory();
    const record = {
      id, userId, mode, createdAt: now(), sequence: 0, events: [], listeners: new Set(),
      session: null, closed: false,
      push(type, data) {
        if (this.closed && type !== "closed") return;
        const event = { id: ++this.sequence, type, data: serializeEvent(data), timestamp: new Date(now()).toISOString() };
        this.events.push(event);
        if (this.events.length > MAX_BUFFERED_EVENTS) this.events.shift();
        for (const listener of this.listeners) listener(event);
      },
    };
    sessions.set(id, record);

    const callbacks = {
      onmessage: (message) => record.push("message", message),
      onerror: (error) => record.push("error", { code: error?.code || "GEMINI_LIVE_ERROR", message: error?.message || "Live audio provider error." }),
      onclose: (event) => {
        record.push("provider_closed", event);
        record.push("closed", { reason: "PROVIDER_CLOSED" });
        record.closed = true;
        record.listeners.clear();
        sessions.delete(record.id);
      },
    };

    try {
      record.session = mode === "conversation"
        ? await mainAIService.connectLiveAudioConversation({ callbacks })
        : await mainAIService.connectLiveAudioTranscription({ callbacks });
    } catch (error) {
      sessions.delete(id);
      throw error;
    }

    return Object.freeze({ sessionId: id, mode, model: record.session.modelKey });
  }

  function subscribe({ userId, sessionId, after = 0, listener } = {}) {
    if (typeof listener !== "function") throw new TypeError("An event listener is required.");
    const record = ownedRecord(userId, sessionId);
    const cursor = Number.isSafeInteger(Number(after)) && Number(after) >= 0 ? Number(after) : 0;
    for (const event of record.events) if (event.id > cursor) listener(event);
    record.listeners.add(listener);
    return () => record.listeners.delete(listener);
  }

  async function send({ userId, sessionId, type, data, mimeType, text } = {}) {
    const record = ownedRecord(userId, sessionId);
    switch (type) {
      case "audio": return record.session.sendAudio({ data, mimeType });
      case "text": return record.session.sendText(text);
      case "video": return record.session.sendVideoFrame({ data, mimeType });
      case "audio_end": return record.session.endAudio();
      default: throw createSessionError("Live audio input type is not supported.", "LIVE_AUDIO_INPUT_INVALID", 400);
    }
  }

  async function close({ userId, sessionId } = {}) {
    const record = ownedRecord(userId, sessionId);
    await closeRecord(record);
    return { sessionId, closed: true };
  }

  return Object.freeze({
    create,
    subscribe,
    send,
    close,
    async closeAll() {
      await Promise.all([...sessions.values()].map(closeRecord));
    },
    get size() { return sessions.size; },
  });
}

export default createLiveAudioSessionService;
