function httpError(message, code, statusCode) {
  return Object.assign(new Error(message), { code, statusCode });
}

function plain(record) {
  return record?.get ? record.get({ plain: true }) : record;
}

export function createChatDataService({ models } = {}) {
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
      return plain(conversation);
    },

    async listConversations(userId) {
      const conversations = await supabase.Conversation.findAll({ where: { user_id: Number(userId) }, order: [["updated_at", "DESC"], ["id", "DESC"]], limit: 100 });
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
      return { conversation, messages: messages.map(plain) };
    },

    async appendTurn({ userId, conversationId, profileId = null, userMessage, assistant }) {
      if (!conversationId) return null;
      const conversation = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
      if (!conversation) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      const current = plain(conversation);
      const requestedProfileId = profileId === null || profileId === undefined || profileId === "" ? null : Number(profileId);
      if ((current.profile_id ?? null) !== requestedProfileId) throw httpError("This conversation is linked to a different AI Profile. Start a new conversation to change profiles.", "CONVERSATION_PROFILE_MISMATCH", 409);
      if (requestedProfileId !== null && !await getAuthorizedProfile(requestedProfileId, userId)) throw httpError("AI Profile not found or unavailable.", "AI_PROFILE_UNAVAILABLE", 404);
      const now = new Date().toISOString();
      await supabase.Message.create({ conversation_id: current.id, role: "user", content: userMessage, created_at: now });
      await supabase.Message.create({ conversation_id: current.id, role: "assistant", content: assistant.reply, provider: assistant.provider ?? null, model: assistant.model ?? null, created_at: new Date().toISOString() });
      await conversation.update({ title: current.title === "New Chat" ? userMessage.slice(0, 60) : current.title, updated_at: new Date().toISOString() });
      return true;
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
            };
          }),
        });
      }
      return {
        exportedAt: new Date().toISOString(),
        conversationCount: output.length,
        messageCount: output.reduce((total, item) => total + item.messages.length, 0),
        conversations: output,
      };
    },

    async deleteAllConversations(userId) {
      const conversations = await supabase.Conversation.findAll({
        where: { user_id: Number(userId) },
        attributes: ["id"],
      });
      const ids = conversations.map((item) => plain(item).id);
      if (!ids.length) return { deletedConversationCount: 0, deletedMessageCount: 0 };
      const deletedMessageCount = await supabase.Message.destroy({ where: { conversation_id: ids } });
      const deletedConversationCount = await supabase.Conversation.destroy({ where: { id: ids, user_id: Number(userId) } });
      return { deletedConversationCount, deletedMessageCount };
    },

    async deleteConversation(userId, conversationId) {
      const conversation = await supabase.Conversation.findOne({ where: { id: Number(conversationId), user_id: Number(userId) } });
      if (!conversation) throw httpError("Conversation not found.", "CONVERSATION_NOT_FOUND", 404);
      await supabase.Message.destroy({ where: { conversation_id: Number(conversationId) } });
      await conversation.destroy();
      return true;
    },
  });
}
