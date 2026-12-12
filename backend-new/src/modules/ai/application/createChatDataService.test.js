import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import Database from "better-sqlite3";
import { createChatDataService } from "./createChatDataService.js";

function model(records = []) {
  const rows = [...records];
  return {
    rows,
    async findByPk(id) { return rows.find((item) => Number(item.id) === Number(id)) || null; },
    async findOne({ where }) { return rows.find((item) => Object.entries(where).every(([key, value]) => item[key] === value)) || null; },
    async findAll({ where = {} } = {}) {
      return rows.filter((item) => Object.entries(where).every(([key, value]) => Array.isArray(value) ? value.includes(item[key]) : item[key] === value));
    },
    async create(value) {
      const row = { id: rows.length + 1, ...value, async update(changes) { Object.assign(this, changes); }, async destroy() { const index = rows.indexOf(this); if (index >= 0) rows.splice(index, 1); } };
      rows.push(row);
      return row;
    },
    async destroy({ where }) {
      const matching = rows.filter((item) => Object.entries(where).every(([key, value]) => Array.isArray(value) ? value.includes(item[key]) : item[key] === value));
      for (const item of matching) rows.splice(rows.indexOf(item), 1);
      return matching.length;
    },
  };
}

function setup() {
  const models = {
    neon: {
      Workspace: model([{ id: 10, owner_user_id: 7 }]),
      WorkspaceMember: model([{ workspace_id: 11, user_id: 7 }]),
    },
    prisma: {
      AIProfile: model([{ id: 4, workspace_id: 10, name: "Developer", provider_id: 3, model: "claude-haiku", system_instructions: "Be concise.", is_enabled: 1 }]),
      AIProvider: model([{ id: 3, name: "Anthropic", slug: "anthropic", is_enabled: 1 }]),
    },
    supabase: { Conversation: model(), Message: model() },
  };
  return { models, service: createChatDataService({ models }) };
}

test("lists only enabled AI Profiles belonging to the authenticated user's workspaces", async () => {
  const { service } = setup();
  const profiles = await service.listProfiles(7);
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].provider_name, "Anthropic");
});

test("creates, reads, appends, and deletes only an owned conversation", async () => {
  const { service, models } = setup();
  const conversation = await service.createConversation({ userId: 7, profileId: 4 });
  assert.equal(conversation.profile_id, 4);
  await service.appendTurn({
    userId: 7,
    conversationId: conversation.id,
    profileId: 4,
    userMessage: "Hello",
    assistant: { reply: "Hi", provider: "Anthropic", model: "claude-haiku" },
  });
  const history = await service.getConversation(7, conversation.id);
  assert.equal(history.messages.length, 2);
  assert.equal(history.messages[1].provider, "Anthropic");
  await assert.rejects(service.getConversation(8, conversation.id), { code: "CONVERSATION_NOT_FOUND" });
  await service.deleteConversation(7, conversation.id);
  assert.equal(models.supabase.Conversation.rows.length, 0);
  assert.equal(models.supabase.Message.rows.length, 0);
});

test("rejects unavailable profiles and attempts to change a conversation profile", async () => {
  const { service } = setup();
  await assert.rejects(service.createConversation({ userId: 8, profileId: 4 }), { code: "AI_PROFILE_UNAVAILABLE" });
  const conversation = await service.createConversation({ userId: 7, profileId: 4 });
  await assert.rejects(service.appendTurn({
    userId: 7, conversationId: conversation.id, profileId: null,
    userMessage: "Hello", assistant: { reply: "Hi" },
  }), { code: "CONVERSATION_PROFILE_MISMATCH" });
});


test("exports only the authenticated user's conversations and messages", async () => {
  const { service } = setup();
  const owned = await service.createConversation({ userId: 7 });
  await service.appendTurn({ userId: 7, conversationId: owned.id, userMessage: "Question", assistant: { reply: "Answer", provider: "Anthropic", model: "claude-haiku" } });
  const other = await service.createConversation({ userId: 8 });
  await service.appendTurn({ userId: 8, conversationId: other.id, userMessage: "Private", assistant: { reply: "Private reply" } });
  const exported = await service.exportConversations(7);
  assert.equal(exported.conversationCount, 1);
  assert.equal(exported.messageCount, 2);
  assert.equal(exported.conversations[0].messages[0].content, "Question");
});

test("deletes all and only the authenticated user's chat history", async () => {
  const { service, models } = setup();
  const owned = await service.createConversation({ userId: 7 });
  await service.appendTurn({ userId: 7, conversationId: owned.id, userMessage: "Mine", assistant: { reply: "Mine too" } });
  const other = await service.createConversation({ userId: 8 });
  await service.appendTurn({ userId: 8, conversationId: other.id, userMessage: "Theirs", assistant: { reply: "Theirs too" } });
  const result = await service.deleteAllConversations(7);
  assert.deepEqual(result, { deletedConversationCount: 1, deletedMessageCount: 2 });
  assert.equal(models.supabase.Conversation.rows.length, 1);
  assert.equal(models.supabase.Conversation.rows[0].user_id, 8);
  assert.equal(models.supabase.Message.rows.length, 2);
});


function setupSqliteChat() {
  const sqlite = new Database(":memory:");
  sqlite.exec(`
    CREATE TABLE conversations (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, title TEXT NOT NULL,
      profile_id INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE messages (
      id INTEGER PRIMARY KEY, conversation_id INTEGER NOT NULL, role TEXT NOT NULL,
      content TEXT NOT NULL, provider TEXT, model TEXT, created_at TEXT NOT NULL
    );
  `);
  return sqlite;
}

test("creates conversations in SQLite with an offline ID and owner-scoped mirror payload", async () => {
  const sqlite = setupSqliteChat();
  const { models } = setup();
  const calls = [];
  const databaseRuntime = {
    async executeWriteWithBackup(options) {
      calls.push(options);
      const data = await options.executeSqliteFallback();
      options.mirror(data, "fallback");
      return { mode: "fallback", data };
    },
  };
  try {
    const service = createChatDataService({ models, databaseRuntime, sqliteConnection: sqlite });
    const conversation = await service.createConversation({ userId: 7 });
    assert.ok(conversation.id < 0);
    assert.equal(conversation.user_id, 7);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM conversations WHERE user_id = 7").get().count, 1);
    assert.equal(calls[0].primaryDatabase, "supabase");
    assert.equal(calls[0].tableName, "conversations");
    assert.equal(calls[0].ownerUserId, 7);
  } finally { sqlite.close(); }
});

test("reads conversation history from SQLite when Supabase is unavailable", async () => {
  const sqlite = setupSqliteChat();
  const { models } = setup();
  models.supabase.Conversation.findOne = async () => { throw Object.assign(new Error("Supabase offline"), { code: "ECONNREFUSED" }); };
  models.supabase.Message.findAll = async () => { throw Object.assign(new Error("Supabase offline"), { code: "ECONNREFUSED" }); };
  try {
    sqlite.prepare("INSERT INTO conversations VALUES (?, ?, ?, ?, ?, ?)").run(-41, 7, "Local chat", null, "2026-12-12T00:00:00.000Z", "2026-12-12T00:00:00.000Z");
    sqlite.prepare("INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?, ?)").run(-42, -41, "user", "Hello offline", null, null, "2026-12-12T00:00:01.000Z");
    const service = createChatDataService({ models, sqliteConnection: sqlite });
    const history = await service.getConversation(7, -41);
    assert.equal(history.conversation.title, "Local chat");
    assert.equal(history.messages.length, 1);
    assert.equal(history.messages[0].content, "Hello offline");
    await assert.rejects(service.getConversation(8, -41), { code: "CONVERSATION_NOT_FOUND" });
  } finally { sqlite.close(); }
});

test("appends a user and assistant message atomically in SQLite during a Supabase outage", async () => {
  const sqlite = setupSqliteChat();
  const { models } = setup();
  models.supabase.Conversation.findOne = async () => { throw Object.assign(new Error("Supabase offline"), { code: "ECONNREFUSED" }); };
  const calls = [];
  const databaseRuntime = {
    async executeWriteWithBackup(options) {
      calls.push(options);
      const data = await options.executeSqliteFallback();
      calls.push({ mirrored: options.mirror(data, "fallback") });
      return { mode: "fallback", data };
    },
  };
  try {
    sqlite.prepare("INSERT INTO conversations VALUES (?, ?, ?, ?, ?, ?)").run(-51, 7, "New Chat", null, "2026-12-12T00:00:00.000Z", "2026-12-12T00:00:00.000Z");
    const service = createChatDataService({ models, databaseRuntime, sqliteConnection: sqlite });
    await service.appendTurn({ userId: 7, conversationId: -51, userMessage: "Question", assistant: { reply: "Answer", provider: "Anthropic", model: "claude-haiku" } });
    const messages = sqlite.prepare("SELECT * FROM messages WHERE conversation_id = ? ORDER BY id").all(-51);
    assert.equal(messages.length, 2);
    assert.deepEqual(messages.map(item => item.role), ["user", "assistant"]);
    assert.equal(messages[1].content, "Answer");
    assert.equal(sqlite.prepare("SELECT title FROM conversations WHERE id = ?").get(-51).title, "Question");
    assert.equal(calls[0].payload.__sqliteBatch, true);
    assert.equal(calls[1].mirrored.length, 3);
    assert.deepEqual(calls[1].mirrored.map(item => item.tableName), ["conversations", "messages", "messages"]);
  } finally { sqlite.close(); }
});


function setupSqliteChat() {
  const sqlite = new Database(":memory:");
  sqlite.exec(`
    CREATE TABLE conversations (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, title TEXT NOT NULL,
      profile_id INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE messages (
      id INTEGER PRIMARY KEY, conversation_id INTEGER NOT NULL, role TEXT NOT NULL,
      content TEXT NOT NULL, provider TEXT, model TEXT, created_at TEXT NOT NULL
    );
  `);
  return sqlite;
}

test("creates conversations in SQLite with an offline ID and owner-scoped mirror payload", async () => {
  const sqlite = setupSqliteChat();
  const { models } = setup();
  const calls = [];
  const databaseRuntime = {
    async executeWriteWithBackup(options) {
      calls.push(options);
      const data = await options.executeSqliteFallback();
      options.mirror(data, "fallback");
      return { mode: "fallback", data };
    },
  };
  try {
    const service = createChatDataService({ models, databaseRuntime, sqliteConnection: sqlite });
    const conversation = await service.createConversation({ userId: 7 });
    assert.ok(conversation.id < 0);
    assert.equal(conversation.user_id, 7);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM conversations WHERE user_id = 7").get().count, 1);
    assert.equal(calls[0].primaryDatabase, "supabase");
    assert.equal(calls[0].tableName, "conversations");
    assert.equal(calls[0].ownerUserId, 7);
  } finally { sqlite.close(); }
});

test("reads conversation history from SQLite when Supabase is unavailable", async () => {
  const sqlite = setupSqliteChat();
  const { models } = setup();
  models.supabase.Conversation.findOne = async () => { throw Object.assign(new Error("Supabase offline"), { code: "ECONNREFUSED" }); };
  models.supabase.Message.findAll = async () => { throw Object.assign(new Error("Supabase offline"), { code: "ECONNREFUSED" }); };
  try {
    sqlite.prepare("INSERT INTO conversations VALUES (?, ?, ?, ?, ?, ?)").run(-41, 7, "Local chat", null, "2026-12-12T00:00:00.000Z", "2026-12-12T00:00:00.000Z");
    sqlite.prepare("INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?, ?)").run(-42, -41, "user", "Hello offline", null, null, "2026-12-12T00:00:01.000Z");
    const service = createChatDataService({ models, sqliteConnection: sqlite });
    const history = await service.getConversation(7, -41);
    assert.equal(history.conversation.title, "Local chat");
    assert.equal(history.messages.length, 1);
    assert.equal(history.messages[0].content, "Hello offline");
    await assert.rejects(service.getConversation(8, -41), { code: "CONVERSATION_NOT_FOUND" });
  } finally { sqlite.close(); }
});

test("appends a user and assistant message atomically in SQLite during a Supabase outage", async () => {
  const sqlite = setupSqliteChat();
  const { models } = setup();
  models.supabase.Conversation.findOne = async () => { throw Object.assign(new Error("Supabase offline"), { code: "ECONNREFUSED" }); };
  const calls = [];
  const databaseRuntime = {
    async executeWriteWithBackup(options) {
      calls.push(options);
      const data = await options.executeSqliteFallback();
      calls.push({ mirrored: options.mirror(data, "fallback") });
      return { mode: "fallback", data };
    },
  };
  try {
    sqlite.prepare("INSERT INTO conversations VALUES (?, ?, ?, ?, ?, ?)").run(-51, 7, "New Chat", null, "2026-12-12T00:00:00.000Z", "2026-12-12T00:00:00.000Z");
    const service = createChatDataService({ models, databaseRuntime, sqliteConnection: sqlite });
    await service.appendTurn({ userId: 7, conversationId: -51, userMessage: "Question", assistant: { reply: "Answer", provider: "Anthropic", model: "claude-haiku" } });
    const messages = sqlite.prepare("SELECT * FROM messages WHERE conversation_id = ? ORDER BY id").all(-51);
    assert.equal(messages.length, 2);
    assert.deepEqual(messages.map(item => item.role), ["user", "assistant"]);
    assert.equal(messages[1].content, "Answer");
    assert.equal(sqlite.prepare("SELECT title FROM conversations WHERE id = ?").get(-51).title, "Question");
    assert.equal(calls[0].payload.__sqliteBatch, true);
    assert.equal(calls[1].mirrored.length, 3);
    assert.deepEqual(calls[1].mirrored.map(item => item.tableName), ["conversations", "messages", "messages"]);
  } finally { sqlite.close(); }
});

test("deletes an owned conversation and its messages atomically in SQLite during an outage", async () => {
  const sqlite = setupSqliteChat();
  const { models } = setup();
  models.supabase.Conversation.findOne = async () => { throw Object.assign(new Error("Supabase offline"), { code: "ECONNREFUSED" }); };
  const databaseRuntime = {
    async executeWriteWithBackup(options) {
      const data = await options.executeSqliteFallback();
      const mirrored = options.mirror(data, "fallback");
      assert.equal(mirrored.every(item => item.operation === "DELETE" && item.ownerUserId === 7), true);
      return { mode: "fallback", data };
    },
  };
  try {
    sqlite.prepare("INSERT INTO conversations VALUES (?, ?, ?, ?, ?, ?)").run(-61, 7, "Delete me", null, "2026-12-12T00:00:00.000Z", "2026-12-12T00:00:00.000Z");
    sqlite.prepare("INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?, ?)").run(-62, -61, "user", "Local", null, null, "2026-12-12T00:00:01.000Z");
    const service = createChatDataService({ models, databaseRuntime, sqliteConnection: sqlite });
    await service.deleteConversation(7, -61);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM conversations").get().count, 0);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM messages").get().count, 0);
    await assert.rejects(service.deleteConversation(8, -61), { code: "CONVERSATION_NOT_FOUND" });
  } finally { sqlite.close(); }
});


test("lists and exports only the authenticated user's SQLite chat history during a Supabase outage", async () => {
  const sqlite = setupSqliteChat();
  const { models } = setup();
  models.supabase.Conversation.findAll = async () => { throw Object.assign(new Error("Supabase offline"), { code: "ECONNREFUSED" }); };
  try {
    sqlite.prepare("INSERT INTO conversations VALUES (?, ?, ?, ?, ?, ?)").run(-71, 7, "My offline chat", null, "2026-12-12T00:00:00.000Z", "2026-12-12T00:00:00.000Z");
    sqlite.prepare("INSERT INTO conversations VALUES (?, ?, ?, ?, ?, ?)").run(-72, 8, "Other user's chat", null, "2026-12-12T00:00:00.000Z", "2026-12-12T00:00:00.000Z");
    sqlite.prepare("INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?, ?)").run(-73, -71, "user", "My private question", null, null, "2026-12-12T00:00:01.000Z");
    sqlite.prepare("INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?, ?)").run(-74, -72, "user", "Not yours", null, null, "2026-12-12T00:00:01.000Z");
    const service = createChatDataService({ models, sqliteConnection: sqlite });
    const listed = await service.listConversations(7);
    assert.equal(listed.length, 1);
    assert.equal(listed[0].last_message, "My private question");
    const exported = await service.exportConversations(7);
    assert.equal(exported.conversationCount, 1);
    assert.equal(exported.messageCount, 1);
    assert.equal(exported.conversations[0].messages[0].content, "My private question");
  } finally { sqlite.close(); }
});
