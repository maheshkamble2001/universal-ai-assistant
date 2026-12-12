import { Router } from "express";

function respondError(res, error) {
  const status = Number(error?.statusCode);
  return res.status(status >= 400 && status <= 599 ? status : 500).json({
    success: false,
    code: error?.code || "CHAT_DATA_REQUEST_FAILED",
    message: error?.message || "Chat data request failed.",
  });
}

export function createChatDataRouter({ authenticate, chatDataService } = {}) {
  if (typeof authenticate !== "function" || !chatDataService) throw new TypeError("Chat data router dependencies are required.");
  const router = Router();


  router.get("/admin/activity", authenticate, async (req, res) => {
    if (Number(req.auth?.roleId) !== 1 || req.auth?.isMasterAdmin !== true) {
      return res.status(403).json({ success: false, code: "MASTER_ADMIN_REQUIRED", message: "Master Admin access is required." });
    }
    try {
      const limit = Math.min(250, Math.max(1, Number.parseInt(req.query?.limit, 10) || 100));
      const userId = req.query?.userId ? Number(req.query.userId) : null;
      if (userId !== null && (!Number.isSafeInteger(userId) || userId < 1)) {
        return res.status(400).json({ success: false, code: "AI_ACTIVITY_USER_ID_INVALID", message: "Invalid user filter." });
      }
      const data = await chatDataService.listAdminAIActivity({
        limit,
        userId,
        search: typeof req.query?.search === "string" ? req.query.search.slice(0, 200) : "",
      });
      return res.status(200).json({ success: true, data });
    } catch (error) { return respondError(res, error); }
  });

  router.get("/profiles", authenticate, async (req, res) => {
    try { return res.status(200).json({ success: true, data: await chatDataService.listProfiles(req.auth.userId) }); }
    catch (error) { return respondError(res, error); }
  });

  router.post("/conversations", authenticate, async (req, res) => {
    try {
      const data = await chatDataService.createConversation({ userId: req.auth.userId, profileId: req.body?.profileId ?? null });
      return res.status(201).json({ success: true, data });
    } catch (error) { return respondError(res, error); }
  });

  router.get("/conversations", authenticate, async (req, res) => {
    try { return res.status(200).json({ success: true, data: await chatDataService.listConversations(req.auth.userId) }); }
    catch (error) { return respondError(res, error); }
  });

  router.get("/conversations/:id/messages", authenticate, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, code: "CONVERSATION_ID_INVALID", message: "Invalid conversation ID." });
      return res.status(200).json({ success: true, data: await chatDataService.getConversation(req.auth.userId, id) });
    } catch (error) { return respondError(res, error); }
  });

  router.get("/conversations/export", authenticate, async (req, res) => {
    try {
      const data = await chatDataService.exportConversations(req.auth.userId);
      return res.status(200).json({ success: true, message: "Your chat data export is ready.", data });
    } catch (error) { return respondError(res, error); }
  });

  router.delete("/conversations", authenticate, async (req, res) => {
    if (req.body?.confirm !== "DELETE_MY_CHAT_HISTORY") {
      return res.status(400).json({ success: false, code: "CHAT_DELETE_CONFIRMATION_REQUIRED", message: "Explicit confirmation is required to delete your chat history." });
    }
    try {
      const data = await chatDataService.deleteAllConversations(req.auth.userId);
      return res.status(200).json({ success: true, message: "Your chat history was deleted.", data });
    } catch (error) { return respondError(res, error); }
  });

  router.delete("/conversations/:id", authenticate, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, code: "CONVERSATION_ID_INVALID", message: "Invalid conversation ID." });
      await chatDataService.deleteConversation(req.auth.userId, id);
      return res.status(200).json({ success: true, message: "Conversation deleted." });
    } catch (error) { return respondError(res, error); }
  });

  return router;
}
