import test from "node:test";
import assert from "node:assert/strict";
import { persistGeneratedChatFiles } from "./persistGeneratedChatFiles.js";
import { parseStorageFileReference } from "../../storage/application/storageFileReference.js";

function manager() {
  const objects = new Map();
  return {
    objects,
    getDefaultProviderId: () => "supabase-storage",
    put: async ({ key, body, contentType, metadata }, providerId) => {
      assert.equal(providerId, "supabase-storage");
      objects.set(key, { body: Buffer.from(body), contentType, metadata });
      return { key };
    },
    deleteFile: async ({ key }) => objects.delete(key),
  };
}

test("persists generated files under the authenticated user's AI-generated directory", async () => {
  const storage = manager();
  const result = await persistGeneratedChatFiles({
    responseData: { generatedFiles: [{ fileName: "../answer.txt", mimeType: "text/plain", base64: Buffer.from("Hello").toString("base64") }] },
    providerManager: storage,
    userId: 71,
    now: new Date("2026-12-14T00:00:00.000Z"),
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].fileName, "_answer.txt");
  assert.equal(result[0].provider, "supabase-storage");
  assert.equal(storage.objects.size, 1);
  const parsed = parseStorageFileReference(result[0].id, 71);
  assert.match(parsed.key, /^users\/71\/ai-generated\/2026\/12\//);
  assert.equal(storage.objects.get(parsed.key).body.toString(), "Hello");
  assert.equal(parseStorageFileReference(result[0].id, 72), null);
});

test("does not fetch remote URLs and validates file payloads", async () => {
  const storage = manager();
  await assert.rejects(persistGeneratedChatFiles({
    responseData: { generatedFiles: [{ fileName: "remote.png", url: "https://example.com/file.png" }] },
    providerManager: storage,
    userId: 71,
  }), /must provide bytes, base64, or a base64 data URL/);
  assert.equal(storage.objects.size, 0);
});

test("rolls back earlier generated objects when a later file is invalid", async () => {
  const storage = manager();
  await assert.rejects(persistGeneratedChatFiles({
    responseData: { generatedFiles: [
      { fileName: "ok.txt", mimeType: "text/plain", base64: Buffer.from("ok").toString("base64") },
      { fileName: "bad.txt", mimeType: "text/plain", base64: "not base64!" },
    ] },
    providerManager: storage,
    userId: 71,
  }));
  assert.equal(storage.objects.size, 0);
});


function chatModel() {
  const rows = [];
  return {
    rows,
    async findOne({ where }) {
      return rows.find((item) => Object.entries(where).every(([key, value]) => item[key] === value)) || null;
    },
    async findAll({ where = {} } = {}) {
      return rows.filter((item) => Object.entries(where).every(([key, value]) => item[key] === value));
    },
    async create(value) {
      const row = {
        id: rows.length + 1,
        ...value,
        async update(changes) { Object.assign(this, changes); },
      };
      rows.push(row);
      return row;
    },
  };
}

test("generated storage references survive assistant-message persistence and conversation history restore", async () => {
  const storage = manager();
  const { createChatDataService } = await import("./createChatDataService.js");
  const models = { supabase: { Conversation: chatModel(), Message: chatModel() } };
  const chat = createChatDataService({ models });
  const conversation = await chat.createConversation({ userId: 71 });
  const pending = await chat.beginTurn({
    userId: 71,
    conversationId: conversation.id,
    userMessage: "Create a report and data file.",
    idempotencyKey: "generated-files-round-trip",
  });
  const generatedFiles = await persistGeneratedChatFiles({
    responseData: {
      generatedFiles: [
        { fileName: "report.txt", mimeType: "text/plain", base64: Buffer.from("Report contents").toString("base64") },
        { fileName: "data.json", mimeType: "application/json", base64: Buffer.from("{\\"ok\\":true}").toString("base64") },
      ],
    },
    providerManager: storage,
    userId: 71,
    now: new Date("2026-12-15T00:00:00.000Z"),
  });

  await chat.completeTurn({
    userId: 71,
    conversationId: conversation.id,
    userMessageId: pending.id,
    assistant: { reply: "Both files are ready.", provider: "Anthropic", model: "claude-haiku-5-5" },
    assistantAttachments: generatedFiles,
  });

  const history = await chat.getConversation(71, conversation.id);
  const restored = history.messages.find((item) => item.role === "assistant");
  assert.deepEqual(restored.attachments, generatedFiles);
  for (const reference of restored.attachments) {
    const parsed = parseStorageFileReference(reference.id, 71);
    assert.ok(parsed);
    assert.ok(storage.objects.has(parsed.key));
    assert.equal(storage.objects.get(parsed.key).metadata.category, "ai-generated");
  }
});
