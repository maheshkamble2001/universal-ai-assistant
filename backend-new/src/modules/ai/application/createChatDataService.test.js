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

test("persists a user message before AI completion and leaves it when generation fails", async () => {
  const { service, models } = setup();
  const conversation = await service.createConversation({ userId: 7, profileId: 4 });
  const attachments = [
    { id: "sp1_image_ref", fileName: "one.png", mimeType: "image/png" },
    { id: "sp1_pdf_ref", fileName: "notes.pdf", mimeType: "application/pdf" },
  ];
  const pending = await service.beginTurn({
    userId: 7,
    conversationId: conversation.id,
    profileId: 4,
    userMessage: "Please inspect these files.",
    attachments,
  });
  let history = await service.getConversation(7, conversation.id);
  assert.equal(history.messages.length, 1);
  assert.equal(history.messages[0].role, "user");
  assert.equal(history.messages[0].attachments.length, 2);
  assert.equal(history.messages[0].id, pending.id);

  await service.completeTurn({
    userId: 7,
    conversationId: conversation.id,
    userMessageId: pending.id,
    assistant: { reply: "I reviewed both files.", provider: "Anthropic", model: "claude-haiku" },
  });
  history = await service.getConversation(7, conversation.id);
  assert.equal(history.messages.length, 2);
  assert.equal(history.messages[1].role, "assistant");
  assert.equal(history.messages[1].content, "I reviewed both files.");
});

test("persists AI-generated attachment references on completed assistant messages", async () => {
  const { service } = setup();
  const conversation = await service.createConversation({ userId: 7 });
  const pending = await service.beginTurn({
    userId: 7,
    conversationId: conversation.id,
    userMessage: "Create a summary file.",
    idempotencyKey: "generated-file-turn",
  });
  const generatedFiles = [
    { id: "sp1_generated_pdf_ref", fileName: "summary.pdf", mimeType: "application/pdf", size: 2048, category: "ai-generated", provider: "supabase-storage" },
    { id: "sp1_generated_json_ref", fileName: "data.json", mimeType: "application/json", size: 128, category: "ai-generated", provider: "supabase-storage" },
  ];

  await service.completeTurn({
    userId: 7,
    conversationId: conversation.id,
    userMessageId: pending.id,
    assistant: { reply: "I created both files.", provider: "Anthropic", model: "claude-haiku-5-5" },
    assistantAttachments: generatedFiles,
  });

  const history = await service.getConversation(7, conversation.id);
  assert.equal(history.messages.length, 2);
  assert.equal(history.messages[1].role, "assistant");
  assert.equal(history.messages[1].attachments.length, 2);
  assert.deepEqual(history.messages[1].attachments, generatedFiles);
  assert.equal(history.messages[1].provider, "Anthropic");
});

test("deduplicates requests, tracks failures, and retries the same user message", async () => {
  const { service, models } = setup();
  const conversation = await service.createConversation({ userId: 7 });
  const attachments = [
    { id: "sp1_image_ref", fileName: "one.png", mimeType: "image/png" },
    { id: "sp1_pdf_ref", fileName: "notes.pdf", mimeType: "application/pdf" },
  ];
  const first = await service.beginTurn({
    userId: 7, conversationId: conversation.id, userMessage: "Review these files.",
    attachments, idempotencyKey: "client-message-1",
  });
  assert.equal(first.processing_status, "pending");
  assert.equal(first.attachments.length, 2);

  const duplicate = await service.beginTurn({
    userId: 7, conversationId: conversation.id, userMessage: "Review these files.",
    attachments, idempotencyKey: "client-message-1",
  });
  assert.equal(duplicate.duplicateRequest, true);
  assert.equal(models.supabase.Message.rows.length, 1);

  const explicitRetry = await service.beginTurn({
    userId: 7, conversationId: conversation.id, userMessage: "Review these files.",
    attachments, idempotencyKey: "client-message-1", retryAttempt: true,
  });
  assert.equal(explicitRetry.id, first.id);
  assert.equal(explicitRetry.processing_status, "pending");
  assert.equal(models.supabase.Message.rows.length, 1);

  await service.failTurn({
    userId: 7, conversationId: conversation.id, userMessageId: first.id,
    error: new Error("Temporary provider failure"),
  });
  assert.equal(first.processing_status, "failed");

  const retry = await service.beginTurn({
    userId: 7, conversationId: conversation.id, userMessage: "Review these files.",
    attachments, idempotencyKey: "client-message-1",
  });
  assert.equal(retry.id, first.id);
  assert.equal(retry.processing_status, "pending");
  assert.equal(models.supabase.Message.rows.length, 1);

  await service.completeTurn({
    userId: 7, conversationId: conversation.id, userMessageId: first.id,
    assistant: { reply: "Reviewed.", provider: "Anthropic", model: "claude-haiku" },
  });
  await service.completeTurn({
    userId: 7, conversationId: conversation.id, userMessageId: first.id,
    assistant: { reply: "Duplicate response must not be inserted." },
  });
  assert.equal(first.processing_status, "completed");
  assert.equal(models.supabase.Message.rows.length, 2);

  const completedDuplicate = await service.beginTurn({
    userId: 7, conversationId: conversation.id, userMessage: "Review these files.",
    attachments, idempotencyKey: "client-message-1",
  });
  assert.equal(completedDuplicate.duplicateRequest, true);
  assert.equal(completedDuplicate.existingAssistant.content, "Reviewed.");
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
  const attachments = [
    { id: "sp1_image_ref", fileName: "one.png", provider: "server-filesystem", inputField: "images", inputIndex: 0 },
    { id: "sp1_doc_ref", fileName: "notes.pdf", provider: "server-filesystem", inputField: "documents", inputIndex: 0 },
  ];
  const generatedFiles = [{ id: "sp1_generated_ref", fileName: "generated.png", mimeType: "image/png", category: "ai-generated", provider: "server-filesystem" }];
  await service.appendTurn({ userId: 7, conversationId: conversation.id, profileId: 4, userMessage: "Files", attachments, assistantAttachments: generatedFiles, assistant: { reply: "Received" } });
  const history = await service.getConversation(7, conversation.id);
  assert.equal(history.messages.length, 4);
  assert.equal(history.messages[2].attachments.length, 2);
  assert.equal(history.messages[2].attachments[1].fileName, "notes.pdf");
  assert.equal(history.messages[3].attachments.length, 1);
  assert.equal(history.messages[3].attachments[0].category, "ai-generated");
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
