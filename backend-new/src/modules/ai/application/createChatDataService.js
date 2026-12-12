import { randomInt, randomUUID } from "node:crypto";

function httpError(message, code, statusCode) {
  return Object.assign(new Error(message), { code, statusCode });
}

function plain(record) {
  return record?.get ? record.get({ plain: true }) : record;
}

export function createChatDataService({ models, databaseRuntime = null, sqliteConnection = null } = {}) {
  const neon = models?.neon;
  const prisma = models?.prisma;
  const supabase = models?.supabase;
  const required = [neon?.Workspace, neon?.WorkspaceMember, prisma?.AIProfile, prisma?.AIProvider, supabase?.Conversation, supabase?.Message];
  if (required.some((model) => !model)) throw new TypeError("Chat data models are incomplete.");
  const isOffline = (error) => ["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "DATABASE_UNAVAILABLE"].includes(error?.original?.code || error?.parent?.code || error?.code);
  const offlineId = (tableName) => {
    if (!sqliteConnection) throw httpError("SQLite chat storage is unavailable.", "SQLITE_CHAT_STORAGE_UNAVAILABLE", 503);
    let id = -randomInt(1, 2147483647);
    while (sqliteConnection.prepare(`SELECT 1 FROM "${tableName}" WHERE id = ?`).get(id)) id = -randomInt(1, 2147483647);
    return id;
  };
  const sqliteConversation = (id, userId) => sqliteConnection.prepare("SELECT * FROM conversations WHERE id = ? AND user_id = ?").get(Number(id), Number(userId)) || null;
  const sqliteMessages = (conversationId) => sqliteConnection.prepare("SELECT * FROM messages WHERE conversation_id = ? ORDER BY id ASC").all(Number(conversationId));

  async function assertWorkspaceAccess(workspaceId, userId) {
    const workspace = await neon.Workspace.findByPk(workspaceId);
    if (!workspace) return false;
    if (Number(plain(workspace).owner_user_id) === Number(userId)) return true;
    return Boolean(await neon.WorkspaceMember.findOne({ where: { workspace_id: workspaceId, user_id: userId } }));
  }

  async function getAuthorizedProfile(profileId, userId) {
    const profile = await prisma.AIProfile.findByPk(profileId);
    if (!profile || Number(plain(profile).is_enabled) !== 1) return null;
    const value = plain(profile);
    if (!await assertWorkspaceAccess(value.workspace_id, userId)) return null;
    const provider = await prisma.AIProvider.findByPk(value.provider_id);
    if (!provider || Number(plain(provider).is_enabled) !== 1) return null;
    return { ...value, provider_name: plain(provider).name };
  }

  const service = Object.freeze({
    async getProfile(userId, profileId) {
      const profile = await getAuthorizedProfile(Number(profileId), userId);
      if (!profile) throw httpError("AI Profile not found or unavailable.", "AI_PROFILE_UNAVAILABLE", 404);
      const provider = await prisma.AIProvider.findByPk(profile.provider_id);
      return { ...profile, provider_slug: plain(provider).slug };
    },

    async listProfiles(userId) {
      const workspaces = await neon.Workspace.findAll({ where: { owner_user_id: userId }, attributes: ["id"] });
      const memberships = await neon.WorkspaceMember.findAll({ where: { user_id: userId }, attributes: ["workspace_id"] });
      const workspaceIds = [...new Set([...workspaces.map((item) => plain(item).id), ...memberships.map((item) => plain(item).workspace_id)])];
      if (!workspaceIds.length) return [];
      const profiles = await prisma.AIProfile.findAll({ where: { workspace_id: workspaceIds, is_enabled: 1 }, order: [["name", "ASC"]] });
      const output = [];
      for (const item of profiles) {
        const profile = plain(item);
        const provider = await prisma.AIProvider.findByPk(profile.provider_id);
        if (provider && Number(plain(provider).is_enabled) === 1) {
          output.push({ id: profile.id, name: profile.name, model: profile.model, provider_name: plain(provider).name, workspace_id: profile.workspace_id });
        }
      }
      return output;
    },

    async createConversation({ userId, profileId = null }) {
      if (!Number.isSafeInteger(Number(userId)) || Number(userId) < 1) throw httpError("Authentication is required.", "AUTH_REQUIRED", 401);
      let selectedProfileId = null;
      if (profileId !== null && profileId !== undefined && profileId !== "") {
        const profile = await getAuthorizedProfile(Number(profileId), userId);
        if (!profile) throw httpError("AI Profile not found or unavailable.", "AI_PROFILE_UNAVAILABLE", 404);
        selectedProfileId = profile.id;
      }
      const now = new Date().toISOString();
      const fallbackRecord = {
        id: databaseRuntime && sqliteConnection ? offlineId("conversations") : null, user_id: Number(userId), title: "New Chat",
        profile_id: selectedProfileId, created_at: now, updated_at: now,
      };
      if (!databaseRuntime || !sqliteConnection) {
        const conversation = await supabase.Conversation.create({
          user_id: Number(userId), title: "New Chat", profile_id: selectedProfileId, created_at: now, updated_at: now,
        });
        return plain(conversation);
      }
      const result = await databaseRuntime.executeWriteWithBackup({
        primaryDatabase: "supabase", operation: "create-chat-conversation", writeOperation: "INSERT",
        tableName: "conversations", recordKey: String(fallbackRecord.id),
        idempotencyKey: "chat:conversation:create:" + randomUUID(), ownerUserId: Number(userId),
        payload: fallbackRecord,
        resolveJournalPayload: (data) => data,
        async executePrimary() {
          const created = await supabase.Conversation.create({
            user_id: Number(userId), title: "New Chat", profile_id: selectedProfileId, created_at: now, updated_at: now,
          });
          return plain(created);
        },
        executeSqliteFallback() {
          sqliteConnection.prepare("INSERT INTO conversations (id, user_id, title, profile_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
            .run(fallbackRecord.id, fallbackRecord.user_id, fallbackRecord.title, fallbackRecord.profile_id, fallbackRecord.created_at, fallbackRecord.updated_at);
          return fallbackRecord;
        },
        mirror: (record) => ({ tableName: "conversations", record, ownerUserId: Number(userId) }),
      });
      return result.data;
    },

    async listConversations(userId) {
      try {
        const conversations = await supabase.Conversation.findAll({ where: { user_id: Number(userId) }, order: [["updated_at", "DESC"], ["id", "DESC"]], limit: 100 });
        const output = [];
        for (const item of conversations) {
          const conversation = plain(item);
          const last = await supabase.Message.findOne({ where: { conversation_id: conversation.id }, order: [["id", "DESC"]], attributes: ["content"] });
          output.push({ ...conversation, last_message: last ? plain(last).content : null });
        }
        return output;
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        return sqliteConnection.prepare(`
          SELECT c.*, (SELECT m.content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message
          FROM conversations c WHERE c.user_id = ? ORDER BY c.updated_at DESC, c.id DESC LIMIT 100
        `).all(Number(userId));
      }
    },

    async getConversation(userId, conversationId) {
      try {
        const item = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
        if (!item) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
        const conversation = plain(item);
        const messages = await supabase.Message.findAll({ where: { conversation_id: conversation.id }, order: [["id", "ASC"]] });
        return { conversation, messages: messages.map(plain) };
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        const conversation = sqliteConversation(conversationId, userId);
        if (!conversation) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
        return { conversation, messages: sqliteMessages(conversation.id) };
      }
    },

    async appendTurn({ userId, conversationId, profileId = null, userMessage, assistant }) {
      if (!conversationId) return null;
      let conversation = null;
      let current = null;
      try {
        conversation = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
        current = conversation ? plain(conversation) : null;
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        current = sqliteConversation(conversationId, userId);
      }
      if (!current) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      const requestedProfileId = profileId === null || profileId === undefined || profileId === "" ? null : Number(profileId);
      if ((current.profile_id ?? null) !== requestedProfileId) throw httpError("This conversation is linked to a different AI Profile. Start a new conversation to change profiles.", "CONVERSATION_PROFILE_MISMATCH", 409);
      if (requestedProfileId !== null && !await getAuthorizedProfile(requestedProfileId, userId)) throw httpError("AI Profile not found or unavailable.", "AI_PROFILE_UNAVAILABLE", 404);
      const now = new Date().toISOString();
      const updatedConversation = {
        ...current,
        title: current.title === "New Chat" ? userMessage.slice(0, 60) : current.title,
        updated_at: now,
      };
      const fallbackUserMessage = { id: databaseRuntime && sqliteConnection ? offlineId("messages") : null, conversation_id: Number(current.id), role: "user", content: userMessage, provider: null, model: null, created_at: now };
      const fallbackAssistantMessage = { id: databaseRuntime && sqliteConnection ? offlineId("messages") : null, conversation_id: Number(current.id), role: "assistant", content: assistant.reply, provider: assistant.provider ?? null, model: assistant.model ?? null, created_at: now };
      if (!databaseRuntime || !sqliteConnection) {
        if (typeof supabase.Message.sequelize?.transaction === "function") {
          await supabase.Message.sequelize.transaction(async (transaction) => {
            await supabase.Message.create({ conversation_id: current.id, role: "user", content: userMessage, created_at: now }, { transaction });
            await supabase.Message.create({ conversation_id: current.id, role: "assistant", content: assistant.reply, provider: assistant.provider ?? null, model: assistant.model ?? null, created_at: now }, { transaction });
            await conversation.update({ title: updatedConversation.title, updated_at: now }, { transaction });
          });
        } else {
          await supabase.Message.create({ conversation_id: current.id, role: "user", content: userMessage, created_at: now });
          await supabase.Message.create({ conversation_id: current.id, role: "assistant", content: assistant.reply, provider: assistant.provider ?? null, model: assistant.model ?? null, created_at: now });
          await conversation.update({ title: updatedConversation.title, updated_at: now });
        }
        return true;
      }
      const fallbackRecords = [
        { tableName: "conversations", operation: "UPDATE", record: updatedConversation, expectedRecord: current },
        { tableName: "messages", operation: "INSERT", record: fallbackUserMessage },
        { tableName: "messages", operation: "INSERT", record: fallbackAssistantMessage },
      ];
      const result = await databaseRuntime.executeWriteWithBackup({
        primaryDatabase: "supabase", operation: "append-chat-turn", writeOperation: "INSERT",
        tableName: "conversations", recordKey: String(current.id),
        idempotencyKey: "chat:turn:" + randomUUID(), ownerUserId: Number(userId),
        payload: { __sqliteBatch: true, records: fallbackRecords },
        resolveJournalPayload: (data) => ({ __sqliteBatch: true, records: data.records }),
        async executePrimary() {
          return supabase.Message.sequelize.transaction(async (transaction) => {
            const latest = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) }, transaction, lock: transaction.LOCK?.UPDATE });
            if (!latest) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
            const baseline = plain(latest);
            if ((baseline.profile_id ?? null) !== requestedProfileId) throw httpError("Conversation profile changed while appending a message.", "CONVERSATION_PROFILE_MISMATCH", 409);
            const user = plain(await supabase.Message.create({ conversation_id: baseline.id, role: "user", content: userMessage, created_at: now }, { transaction }));
            const reply = plain(await supabase.Message.create({ conversation_id: baseline.id, role: "assistant", content: assistant.reply, provider: assistant.provider ?? null, model: assistant.model ?? null, created_at: now }, { transaction }));
            const nextConversation = { ...baseline, title: baseline.title === "New Chat" ? userMessage.slice(0, 60) : baseline.title, updated_at: now };
            await latest.update({ title: nextConversation.title, updated_at: now }, { transaction });
            return { records: [
              { tableName: "conversations", operation: "UPDATE", record: nextConversation, expectedRecord: baseline },
              { tableName: "messages", operation: "INSERT", record: user },
              { tableName: "messages", operation: "INSERT", record: reply },
            ] };
          });
        },
        executeSqliteFallback() {
          return sqliteConnection.transaction(() => {
            const latest = sqliteConversation(current.id, userId);
            if (!latest) throw httpError("Conversation not found in local backup.", "CONVERSATION_NOT_FOUND", 404);
            if ((latest.profile_id ?? null) !== requestedProfileId) throw httpError("Conversation profile changed in local backup.", "CONVERSATION_PROFILE_MISMATCH", 409);
            if (latest.updated_at !== current.updated_at || latest.title !== current.title) {
              throw httpError("Conversation changed in local backup; retry the message to avoid overwriting newer data.", "CONVERSATION_CHANGED", 409);
            }
            sqliteConnection.prepare("UPDATE conversations SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?")
              .run(updatedConversation.title, now, current.id, Number(userId));
            sqliteConnection.prepare("INSERT INTO messages (id, conversation_id, role, content, provider, model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
              .run(fallbackUserMessage.id, fallbackUserMessage.conversation_id, fallbackUserMessage.role, fallbackUserMessage.content, fallbackUserMessage.provider, fallbackUserMessage.model, fallbackUserMessage.created_at);
            sqliteConnection.prepare("INSERT INTO messages (id, conversation_id, role, content, provider, model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
              .run(fallbackAssistantMessage.id, fallbackAssistantMessage.conversation_id, fallbackAssistantMessage.role, fallbackAssistantMessage.content, fallbackAssistantMessage.provider, fallbackAssistantMessage.model, fallbackAssistantMessage.created_at);
            return { records: [
              { tableName: "conversations", operation: "UPDATE", record: updatedConversation, expectedRecord: latest },
              { tableName: "messages", operation: "INSERT", record: fallbackUserMessage },
              { tableName: "messages", operation: "INSERT", record: fallbackAssistantMessage },
            ] };
          })();
        },
        mirror: (data) => data.records.map((item) => ({ tableName: item.tableName, record: item.record, ownerUserId: Number(userId) })),
      });
      return true;
    },

    async exportConversations(userId) {
      const exportRows = async (conversations, readFromSqlite) => {
        const output = [];
        for (const item of conversations) {
          const conversation = plain(item);
          const messages = readFromSqlite
            ? sqliteConnection.prepare("SELECT * FROM messages WHERE conversation_id = ? AND role IN ('user', 'assistant') ORDER BY id ASC").all(conversation.id)
            : await supabase.Message.findAll({
              where: { conversation_id: conversation.id, role: ["user", "assistant"] },
              order: [["id", "ASC"]],
            });
          output.push({
            ...conversation,
            messages: messages.map((message) => {
              const value = plain(message);
              return {
                role: value.role,
                content: value.content,
                provider: value.provider ?? null,
                model: value.model ?? null,
                createdAt: value.created_at ?? null,
              };
            }),
          });
        }
        return output;
      };
      try {
        const conversations = await supabase.Conversation.findAll({
          where: { user_id: Number(userId) },
          order: [["created_at", "ASC"], ["id", "ASC"]],
        });
        let output;
        try {
          output = await exportRows(conversations, false);
        } catch (error) {
          if (!sqliteConnection || !isOffline(error)) throw error;
          const localConversations = sqliteConnection.prepare("SELECT * FROM conversations WHERE user_id = ? ORDER BY created_at ASC, id ASC").all(Number(userId));
          output = await exportRows(localConversations, true);
        }
        return {
          exportedAt: new Date().toISOString(),
          conversationCount: output.length,
          messageCount: output.reduce((total, item) => total + item.messages.length, 0),
          conversations: output,
        };
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        const conversations = sqliteConnection.prepare("SELECT * FROM conversations WHERE user_id = ? ORDER BY created_at ASC, id ASC").all(Number(userId));
        const output = await exportRows(conversations, true);
        return {
          exportedAt: new Date().toISOString(),
          conversationCount: output.length,
          messageCount: output.reduce((total, item) => total + item.messages.length, 0),
          conversations: output,
        };
      }
    },

    async deleteAllConversations(userId) {
      let conversations;
      try {
        conversations = await supabase.Conversation.findAll({
          where: { user_id: Number(userId) }, attributes: ["id"], order: [["id", "ASC"]],
        });
        conversations = conversations.map((item) => plain(item).id);
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        conversations = sqliteConnection.prepare("SELECT id FROM conversations WHERE user_id = ? ORDER BY id ASC").all(Number(userId)).map((item) => item.id);
      }
      let deletedMessageCount = 0;
      let deletedConversationCount = 0;
      for (const id of conversations) {
        const history = await service.getConversation(userId, id);
        deletedMessageCount += history.messages.length;
        await service.deleteConversation(userId, id);
        deletedConversationCount += 1;
      }
      return { deletedConversationCount, deletedMessageCount };
    },

    async deleteConversation(userId, conversationId) {
      let conversation = null;
      let current = null;
      let messageRecords = [];
      try {
        conversation = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
        current = conversation ? plain(conversation) : null;
        if (current) messageRecords = (await supabase.Message.findAll({ where: { conversation_id: current.id } })).map(plain);
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        current = sqliteConversation(conversationId, userId);
        if (current) messageRecords = sqliteMessages(current.id);
      }
      if (!current) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      if (!databaseRuntime || !sqliteConnection) {
        if (typeof supabase.Message.sequelize?.transaction === "function") {
          await supabase.Message.sequelize.transaction(async (transaction) => {
            await supabase.Message.destroy({ where: { conversation_id: Number(conversationId) }, transaction });
            await supabase.Conversation.destroy({ where: { id: Number(conversationId), user_id: Number(userId) }, transaction });
          });
        } else {
          await supabase.Message.destroy({ where: { conversation_id: Number(conversationId) } });
          await supabase.Conversation.destroy({ where: { id: Number(conversationId), user_id: Number(userId) } });
        }
        return true;
      }
      const fallbackRecords = [
        ...messageRecords.map((record) => ({ tableName: "messages", operation: "DELETE", record, expectedRecord: record, recordKey: { id: record.id } })),
        { tableName: "conversations", operation: "DELETE", record: current, expectedRecord: current, recordKey: { id: current.id } },
      ];
      const result = await databaseRuntime.executeWriteWithBackup({
        primaryDatabase: "supabase", operation: "delete-chat-conversation", writeOperation: "INSERT",
        tableName: "conversations", recordKey: String(current.id),
        idempotencyKey: "chat:conversation:delete:" + randomUUID(), ownerUserId: Number(userId),
        payload: { __sqliteBatch: true, records: fallbackRecords },
        resolveJournalPayload: (data) => ({ __sqliteBatch: true, records: data.records }),
        async executePrimary() {
          return supabase.Message.sequelize.transaction(async (transaction) => {
            const latest = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) }, transaction, lock: transaction.LOCK?.UPDATE });
            if (!latest) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
            const latestMessages = (await supabase.Message.findAll({ where: { conversation_id: Number(conversationId) }, transaction })).map(plain);
            const latestConversation = plain(latest);
            for (const record of latestMessages) await supabase.Message.destroy({ where: { id: record.id, conversation_id: latestConversation.id }, transaction });
            await latest.destroy({ transaction });
            return { records: [
              ...latestMessages.map((record) => ({ tableName: "messages", operation: "DELETE", record, expectedRecord: record, recordKey: { id: record.id } })),
              { tableName: "conversations", operation: "DELETE", record: latestConversation, expectedRecord: latestConversation, recordKey: { id: latestConversation.id } },
            ] };
          });
        },
        executeSqliteFallback() {
          return sqliteConnection.transaction(() => {
            const latest = sqliteConversation(current.id, userId);
            if (!latest) throw httpError("Conversation not found in local backup.", "CONVERSATION_NOT_FOUND", 404);
            if (latest.updated_at !== current.updated_at || latest.title !== current.title) {
              throw httpError("Conversation changed in local backup; retry deletion to avoid deleting newer data.", "CONVERSATION_CHANGED", 409);
            }
            const latestMessages = sqliteMessages(current.id);
            sqliteConnection.prepare("DELETE FROM messages WHERE conversation_id = ?").run(current.id);
            sqliteConnection.prepare("DELETE FROM conversations WHERE id = ? AND user_id = ?").run(current.id, Number(userId));
            return { records: [
              ...latestMessages.map((record) => ({ tableName: "messages", operation: "DELETE", record, expectedRecord: record, recordKey: { id: record.id } })),
              { tableName: "conversations", operation: "DELETE", record: latest, expectedRecord: latest, recordKey: { id: latest.id } },
            ] };
          })();
        },
        mirror: (data) => data.records.map((item) => ({ ...item, ownerUserId: Number(userId) })),
      });
      return true;
    },
  });
  return service;
}