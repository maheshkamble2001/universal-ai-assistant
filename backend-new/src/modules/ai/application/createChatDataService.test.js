import test from "node:test";
import assert from "node:assert/strict";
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


test("persists Server Storage references in the existing message content field and restores them on reload/export", async () => {
  const { service, models } = setup();
  const conversation = await service.createConversation({ userId: 7 });
  const storageAttachments = [{
    id: "a".repeat(64),
    fileName: "design.png",
    category: "image",
    mimeType: "image/png",
    size: 2048,
    provider: "server",
    inputField: "images",
    inputIndex: 0,
  }];
  await service.appendTurn({
    userId: 7,
    conversationId: conversation.id,
    userMessage: "Review this image",
    storageAttachments,
    assistant: { reply: "I can review it.", provider: "Anthropic", model: "claude-haiku" },
  });

  const rawUserMessage = models.supabase.Message.rows[0];
  assert.equal(typeof rawUserMessage.content, "string");
  assert.ok(rawUserMessage.content.startsWith("__CHAT_MESSAGE_V1__:"));
  const history = await service.getConversation(7, conversation.id);
  assert.equal(history.messages[0].content, "Review this image");
  assert.deepEqual(history.messages[0].storageAttachments, storageAttachments);
  assert.deepEqual(history.messages[1].storageAttachments, []);

  const exported = await service.exportConversations(7);
  assert.equal(exported.conversations[0].messages[0].content, "Review this image");
  assert.deepEqual(exported.conversations[0].messages[0].storageAttachments, storageAttachments);
});

test("keeps legacy plain-text chat messages compatible without storage metadata", async () => {
  const { service, models } = setup();
  const conversation = await service.createConversation({ userId: 7 });
  await service.appendTurn({
    userId: 7,
    conversationId: conversation.id,
    userMessage: "Legacy-compatible message",
    assistant: { reply: "Legacy-compatible reply" },
  });
  const history = await service.getConversation(7, conversation.id);
  assert.equal(history.messages[0].content, "Legacy-compatible message");
  assert.deepEqual(history.messages[0].storageAttachments, []);
  assert.equal(models.supabase.Message.rows[0].content, "Legacy-compatible message");
});
