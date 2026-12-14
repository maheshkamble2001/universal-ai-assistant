function httpError(message, code, statusCode) {
  return Object.assign(new Error(message), { code, statusCode });
}

function plain(record) {
  return record?.get ? record.get({ plain: true }) : record;
}

export function createChatDataService({ models, activityService = null } = {}) {
  const neon = models?.neon;
  const prisma = models?.prisma;
  const supabase = models?.supabase;
  if (!supabase?.Conversation || !supabase?.Message) throw new TypeError("Supabase chat models are incomplete.");

  function assertProfileModels() {
    if (!neon?.Workspace || !neon?.WorkspaceMember || !prisma?.AIProfile || !prisma?.AIProvider) {
      throw httpError("AI Profiles require connected Neon workspace and Prisma profile databases.", "PROFILE_DATABASE_UNAVAILABLE", 503);
    }
  }

  async function assertWorkspaceAccess(workspaceId, userId) {
    assertProfileModels();
    const workspace = await neon.Workspace.findByPk(workspaceId);
    if (!workspace) return false;
    if (Number(plain(workspace).owner_user_id) === Number(userId)) return true;
    return Boolean(await neon.WorkspaceMember.findOne({ where: { workspace_id: workspaceId, user_id: userId } }));
  }

  async function getAuthorizedProfile(profileId, userId) {
    assertProfileModels();
    const profile = await prisma.AIProfile.findByPk(profileId);
    if (!profile || Number(plain(profile).is_enabled) !== 1) return null;
    const value = plain(profile);
    if (!await assertWorkspaceAccess(value.workspace_id, userId)) return null;
    const provider = await prisma.AIProvider.findByPk(value.provider_id);
    if (!provider || Number(plain(provider).is_enabled) !== 1) return null;
    return { ...value, provider_name: plain(provider).name };
  }

  return Object.freeze({
    async getProfile(userId, profileId) {
      assertProfileModels();
      const profile = await getAuthorizedProfile(Number(profileId), userId);
      if (!profile) throw httpError("AI Profile not found or unavailable.", "AI_PROFILE_UNAVAILABLE", 404);
      const provider = await prisma.AIProvider.findByPk(profile.provider_id);
      return { ...profile, provider_slug: plain(provider).slug };
    },

    async listProfiles(userId) {
      assertProfileModels();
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
      const conversation = await supabase.Conversation.create({
        user_id: Number(userId), title: "New Chat", profile_id: selectedProfileId, created_at: now, updated_at: now,
      });
      const created = plain(conversation);
      if (activityService?.record) await activityService.record({
        actorUserId: userId, actorType: "USER", module: "AI",
        action: "ai.chat.conversation.created", entityType: "conversation",
        entityId: created.id, outcome: "SUCCESS",
        details: { profileId: selectedProfileId },
      });
      return created;
    },

    async listConversations(userId) {
      const conversations = await supabase.Conversation.findAll({ where: { user_id: Number(userId) }, order: [["updated_at", "DESC"], ["id", "DESC"]], limit: 100 });
      if (activityService?.record) await activityService.record({ actorUserId: userId, actorType: "USER", module: "AI", action: "ai.chat.conversations.listed", entityType: "conversation_list", outcome: "SUCCESS", details: { resultCount: conversations.length } });
      const output = [];
      for (const item of conversations) {
        const conversation = plain(item);
        const last = await supabase.Message.findOne({ where: { conversation_id: conversation.id }, order: [["id", "DESC"]], attributes: ["content"] });
        output.push({ ...conversation, last_message: last ? plain(last).content : null });
      }
      return output;
    },

    async getConversation(userId, conversationId) {
      const item = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
      if (!item) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      const conversation = plain(item);
      const messages = await supabase.Message.findAll({ where: { conversation_id: conversation.id }, order: [["id", "ASC"]] });
      if (activityService?.record) await activityService.record({ actorUserId: userId, actorType: "USER", module: "AI", action: "ai.chat.conversation.opened", entityType: "conversation", entityId: conversation.id, outcome: "SUCCESS", details: { messageCount: messages.length } });
      return { conversation, messages: messages.map(plain) };
    },

    async beginTurn({ userId, conversationId, profileId = null, userMessage, attachments = [], idempotencyKey = null, retryOfMessageId = null, retryAttempt = false }) {
      if (!conversationId) return null;
      const conversation = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
      if (!conversation) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      const current = plain(conversation);
      const requestedProfileId = profileId === null || profileId === undefined || profileId === "" ? null : Number(profileId);
      if ((current.profile_id ?? null) !== requestedProfileId) throw httpError("This conversation is linked to a different AI Profile. Start a new conversation to change profiles.", "CONVERSATION_PROFILE_MISMATCH", 409);
      if (requestedProfileId !== null && !await getAuthorizedProfile(requestedProfileId, userId)) throw httpError("AI Profile not found or unavailable.", "AI_PROFILE_UNAVAILABLE", 404);
      const key = typeof idempotencyKey === "string" && idempotencyKey.trim() ? idempotencyKey.trim().slice(0, 128) : null;
      if (key) {
        const duplicate = await supabase.Message.findOne({ where: { conversation_id: current.id, role: "user", idempotency_key: key } });
        if (duplicate) {
          const duplicateValue = plain(duplicate);
          if (duplicateValue.processing_status === "failed" || (duplicateValue.processing_status === "pending" && retryAttempt === true)) {
            await duplicate.update({ processing_status: "pending", processing_error: null });
            return plain(duplicate);
          }
          const existingAssistant = duplicateValue.processing_status === "completed"
            ? await supabase.Message.findOne({ where: { conversation_id: current.id, role: "assistant", idempotency_key: key } })
            : null;
          return {
            ...duplicateValue,
            duplicateRequest: true,
            existingAssistant: existingAssistant ? plain(existingAssistant) : null,
          };
        }
      }
      const normalizedAttachments = Array.isArray(attachments)
        ? attachments.filter((item) => item && typeof item.id === "string" && typeof item.fileName === "string").slice(0, 100)
        : [];
      let created = null;
      if (retryOfMessageId !== null && retryOfMessageId !== undefined && retryOfMessageId !== "") {
        created = await supabase.Message.findOne({ where: { id: Number(retryOfMessageId), conversation_id: current.id, role: "user" } });
        if (!created) throw httpError("The original user message for retry was not found.", "CHAT_RETRY_MESSAGE_NOT_FOUND", 404);
        await created.update({
          idempotency_key: key,
          processing_status: "pending",
          processing_error: null,
        });
      } else {
        created = await supabase.Message.create({
          conversation_id: current.id,
          role: "user",
          content: String(userMessage || ""),
          attachments: normalizedAttachments,
          idempotency_key: key,
          processing_status: "pending",
          processing_error: null,
          created_at: new Date().toISOString(),
        });
      }
      await conversation.update({
        title: current.title === "New Chat" ? String(userMessage || "").slice(0, 60) : current.title,
        updated_at: new Date().toISOString(),
      });
      return plain(created);
    },

    async completeTurn({ userId, conversationId, userMessageId, assistant, assistantAttachments = [] }) {
      if (!conversationId || !userMessageId) return null;
      const conversation = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
      if (!conversation) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      const userMessage = await supabase.Message.findOne({
        where: { id: Number(userMessageId), conversation_id: Number(conversationId), role: "user" },
      });
      if (!userMessage) throw httpError("The pending user message could not be found.", "CHAT_PENDING_MESSAGE_NOT_FOUND", 404);
      const key = plain(userMessage).idempotency_key ?? null;
      const existingAssistant = key ? await supabase.Message.findOne({ where: { conversation_id: Number(conversationId), role: "assistant", idempotency_key: key } }) : null;
      if (!existingAssistant) {
        const normalizedAttachments = Array.isArray(assistantAttachments)
          ? assistantAttachments.filter((item) => item && typeof item.id === "string" && typeof item.fileName === "string").slice(0, 20)
          : [];
        await supabase.Message.create({
          conversation_id: Number(conversationId),
          role: "assistant",
          content: String(assistant?.reply ?? assistant?.response ?? ""),
          attachments: normalizedAttachments,
          idempotency_key: key,
          processing_status: "completed",
          provider: assistant?.provider ?? null,
          model: assistant?.model ?? null,
          created_at: new Date().toISOString(),
        });
      }
      await userMessage.update({ processing_status: "completed", processing_error: null });
      await conversation.update({ updated_at: new Date().toISOString() });
      return true;
    },

    async failTurn({ userId, conversationId, userMessageId, error }) {
      if (!conversationId || !userMessageId) return null;
      const conversation = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
      if (!conversation) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      const userMessage = await supabase.Message.findOne({
        where: { id: Number(userMessageId), conversation_id: Number(conversationId), role: "user" },
      });
      if (!userMessage) throw httpError("The pending user message could not be found.", "CHAT_PENDING_MESSAGE_NOT_FOUND", 404);
      const message = String(error?.message || error || "AI request failed.").slice(0, 500);
      await userMessage.update({ processing_status: "failed", processing_error: message });
      return true;
    },

    async appendTurn({ userId, conversationId, profileId = null, userMessage, assistant, attachments = [], assistantAttachments = [] }) {
      if (!conversationId) return null;
      const conversation = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
      if (!conversation) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      const current = plain(conversation);
      const requestedProfileId = profileId === null || profileId === undefined || profileId === "" ? null : Number(profileId);
      if ((current.profile_id ?? null) !== requestedProfileId) throw httpError("This conversation is linked to a different AI Profile. Start a new conversation to change profiles.", "CONVERSATION_PROFILE_MISMATCH", 409);
      if (requestedProfileId !== null && !await getAuthorizedProfile(requestedProfileId, userId)) throw httpError("AI Profile not found or unavailable.", "AI_PROFILE_UNAVAILABLE", 404);
      const normalizedAttachments = Array.isArray(attachments) ? attachments.filter((item) => item && typeof item.id === "string" && typeof item.fileName === "string").slice(0, 100) : [];
      const now = new Date().toISOString();
      await supabase.Message.create({ conversation_id: current.id, role: "user", content: userMessage, attachments: normalizedAttachments, created_at: now });
      await supabase.Message.create({ conversation_id: current.id, role: "assistant", content: assistant.reply, attachments: Array.isArray(assistantAttachments) ? assistantAttachments.filter((item) => item && typeof item.id === "string" && typeof item.fileName === "string").slice(0, 20) : [], provider: assistant.provider ?? null, model: assistant.model ?? null, created_at: new Date().toISOString() });
      await conversation.update({ title: current.title === "New Chat" ? userMessage.slice(0, 60) : current.title, updated_at: new Date().toISOString() });

      return true;
    },


    async listAdminAIActivity({ limit = 100, userId = null, search = "" } = {}) {
      if (!neon?.User || !neon?.Role) {
        throw httpError("User directory is unavailable for AI activity reporting.", "AI_ACTIVITY_USERS_UNAVAILABLE", 503);
      }
      const safeLimit = Math.min(250, Math.max(1, Number.parseInt(limit, 10) || 100));
      const conversations = await supabase.Conversation.findAll({
        order: [["updated_at", "DESC"], ["id", "DESC"]],
        limit: 500,
      });
      if (!conversations.length) return { items: [], total: 0, limit: safeLimit };
      const conversationValues = conversations.map(plain);
      const conversationIds = conversationValues.map((item) => item.id);
      const conversationById = new Map(conversationValues.map((item) => [Number(item.id), item]));
      const messages = await supabase.Message.findAll({
        where: { conversation_id: conversationIds },
        order: [["id", "DESC"]],
        limit: Math.min(2000, safeLimit * 8),
      });
      const messageValues = messages.map(plain).sort((a, b) => Number(a.id) - Number(b.id));
      const userIds = [...new Set(conversationValues.map((item) => Number(item.user_id)).filter(Number.isSafeInteger))];
      const [users, roles] = await Promise.all([
        neon.User.findAll({ where: { id: userIds }, attributes: ["id", "full_name", "email", "role_id", "is_active"] }),
        neon.Role.findAll({ attributes: ["id", "name"] }),
      ]);
      const userById = new Map(users.map((item) => { const value = plain(item); return [Number(value.id), value]; }));
      const roleById = new Map(roles.map((item) => { const value = plain(item); return [Number(value.id), value.name]; }));
      const redact = (value) => String(value ?? "")
        .replace(/(Bearer\s+)[A-Za-z0-9._~+\\/-]+=*/gi, "$1[REDACTED]")
        .replace(/\b(sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|gh[pousr]_[A-Za-z0-9_]{20,})\b/g, "[REDACTED_SECRET]")
        .replace(/((?:api[_-]?key|password|secret|access[_-]?token)\s*[:=]\s*)[^\s,;]+/gi, "$1[REDACTED]");
      const byConversation = new Map();
      for (const message of messageValues) {
        const key = Number(message.conversation_id);
        if (!byConversation.has(key)) byConversation.set(key, []);
        byConversation.get(key).push(message);
      }
      const items = [];
      for (const [conversationId, list] of byConversation) {
        const conversation = conversationById.get(conversationId);
        if (!conversation) continue;
        const user = userById.get(Number(conversation.user_id));
        let pendingInput = null;
        const pushInteraction = (input, output = null) => {
          if (!input) return;
          items.push({
            id: Number(input.id),
            conversationId,
            conversationTitle: conversation.title || "New Chat",
            requestedAt: input.created_at || conversation.created_at || null,
            respondedAt: output?.created_at || null,
            status: output ? "SUCCESS" : "NO_RESPONSE_RECORDED",
            inputType: "TEXT",
            input: redact(input.content),
            output: output ? redact(output.content) : null,
            provider: output?.provider || null,
            model: output?.model || null,
            user: user ? {
              id: Number(user.id),
              name: user.full_name || "Unknown User",
              email: user.email || null,
              role: roleById.get(Number(user.role_id)) || "Unknown",
              isActive: Number(user.is_active) === 1,
            } : { id: Number(conversation.user_id), name: "Unknown User", email: null, role: "Unknown", isActive: false },
          });
        };
        for (const message of list) {
          if (message.role === "user") {
            if (pendingInput) pushInteraction(pendingInput);
            pendingInput = message;
          } else if (message.role === "assistant" && pendingInput) {
            pushInteraction(pendingInput, message);
            pendingInput = null;
          }
        }
        if (pendingInput) pushInteraction(pendingInput);
      }
      const needle = String(search || "").trim().toLowerCase();
      const filtered = items
        .filter((item) => !userId || Number(item.user.id) === Number(userId))
        .filter((item) => !needle || [
          item.user.name, item.user.email, item.user.role, item.input, item.output,
          item.provider, item.model, item.conversationTitle,
        ].some((value) => String(value || "").toLowerCase().includes(needle)))
        .sort((a, b) => String(b.requestedAt || "").localeCompare(String(a.requestedAt || "")));
      return { items: filtered.slice(0, safeLimit), total: filtered.length, limit: safeLimit };
    },

    async exportConversations(userId) {
      const conversations = await supabase.Conversation.findAll({
        where: { user_id: Number(userId) },
        order: [["created_at", "ASC"], ["id", "ASC"]],
      });
      const output = [];
      for (const item of conversations) {
        const conversation = plain(item);
        const messages = await supabase.Message.findAll({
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
              attachments: Array.isArray(value.attachments) ? value.attachments : [],
            };
          }),
        });
      }
      const result = {
        exportedAt: new Date().toISOString(),
        conversationCount: output.length,
        messageCount: output.reduce((total, item) => total + item.messages.length, 0),
        conversations: output,
      };
      if (activityService?.record) await activityService.record({
        actorUserId: userId, actorType: "USER", module: "AI",
        action: "ai.chat.conversations.exported", entityType: "conversation_export",
        outcome: "SUCCESS",
        details: { conversationCount: result.conversationCount, messageCount: result.messageCount },
      });
      return result;
    },

    async deleteAllConversations(userId) {
      const conversations = await supabase.Conversation.findAll({
        where: { user_id: Number(userId) },
        attributes: ["id"],
      });
      const ids = conversations.map((item) => plain(item).id);
      if (!ids.length) return { deletedConversationCount: 0, deletedMessageCount: 0 };
      const deletedMessageCount = await supabase.Message.destroy({ where: { conversation_id: ids } });
      if (activityService?.record && deletedMessageCount > 0) await activityService.record({
        actorUserId: userId, actorType: "USER", module: "AI",
        action: "ai.chat.messages.bulk_deleted", entityType: "message",
        outcome: "SUCCESS", details: { deletedCount: deletedMessageCount, conversationCount: ids.length },
      });
      const deletedConversationCount = await supabase.Conversation.destroy({ where: { id: ids, user_id: Number(userId) } });
      if (activityService?.record && deletedConversationCount > 0) await activityService.record({
        actorUserId: userId, actorType: "USER", module: "AI",
        action: "ai.chat.conversations.bulk_deleted", entityType: "conversation",
        outcome: "SUCCESS", details: { deletedCount: deletedConversationCount },
      });
      return { deletedConversationCount, deletedMessageCount };
    },

    async deleteConversation(userId, conversationId) {
      const conversation = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
      if (!conversation) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      const deletedMessageCount = await supabase.Message.destroy({ where: { conversation_id: Number(conversationId) } });
      if (activityService?.record && deletedMessageCount > 0) await activityService.record({
        actorUserId: userId, actorType: "USER", module: "AI",
        action: "ai.chat.messages.deleted", entityType: "message",
        entityId: conversationId, outcome: "SUCCESS",
        details: { deletedCount: deletedMessageCount, conversationId: Number(conversationId) },
      });
      await conversation.destroy();
      if (activityService?.record) await activityService.record({
        actorUserId: userId, actorType: "USER", module: "AI",
        action: "ai.chat.conversation.deleted", entityType: "conversation",
        entityId: conversationId, outcome: "SUCCESS",
      });
      return true;
    },
  });
}
