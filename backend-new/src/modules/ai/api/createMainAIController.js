import { AI_UTILITY_SCOPES } from "../../ai-utilities/domain/utilityCatalog.js";

export function createMainAIController({ mainAIService, chatAIUtilityService = null, progressService = null, chatDataService = null, activityService = null } = {}) {
  if (!mainAIService || typeof mainAIService.generate !== "function") {
    throw new TypeError("Main AI service is required.");
  }

  return Object.freeze({
    async status(_req, res) {
      try {
        return res.status(200).json({ success: true, data: await mainAIService.getStatus() });
      } catch {
        return res.status(503).json({ success: false, message: "Main AI status is temporarily unavailable.", code: "AI_STATUS_UNAVAILABLE" });
      }
    },

    async progress(req, res) {
      const progressId = String(req.params?.progressId || "");
      if (!/^[0-9a-f-]{36}$/i.test(progressId)) {
        return res.status(400).json({ success: false, code: "AI_PROGRESS_ID_INVALID", message: "A valid progress ID is required." });
      }
      if (!progressService) {
        return res.status(503).json({ success: false, code: "AI_PROGRESS_UNAVAILABLE", message: "AI progress reporting is unavailable." });
      }
      try {
        const data = await progressService.get(progressId, req.auth?.userId);
        if (!data) return res.status(404).json({ success: false, code: "AI_PROGRESS_NOT_FOUND", message: "Progress was not found or has expired." });
        return res.status(200).json({ success: true, data });
      } catch {
        return res.status(503).json({ success: false, code: "AI_PROGRESS_UNAVAILABLE", message: "AI progress is temporarily unavailable." });
      }
    },

    async chat(req, res) {
      const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
      const actorUserId = req.auth?.userId ?? null;
      const requestId = req.requestId || req.id || req.headers["x-request-id"] || null;
      const recordImageValidationFailure = async (code, mimeType = null) => {
        try {
          await activityService?.record?.({
            actorUserId, actorType: "USER", module: "AI",
            action: "ai.chat.image.validation_failed", entityType: "chat_request",
            outcome: "FAILURE", requestId,
            details: { inputType: "image", code, mimeType },
          });
        } catch { /* validation logging must not affect request handling */ }
      };
      const rawImages = Array.isArray(req.body?.images) ? req.body.images : req.body?.image ? [req.body.image] : [];
      const hasImageInput = req.body?.images !== undefined || req.body?.image !== undefined;
      const images = [];
      const MAX_IMAGES = 20, MAX_IMAGE_BYTES = 5 * 1024 * 1024, MAX_TOTAL_IMAGE_BYTES = 40 * 1024 * 1024;
      if (hasImageInput && (!Array.isArray(rawImages) || rawImages.length < 1 || rawImages.length > MAX_IMAGES)) {
        await recordImageValidationFailure("CHAT_IMAGE_COUNT_INVALID");
        return res.status(400).json({ success: false, code: "CHAT_IMAGE_COUNT_INVALID", message: "Attach between 1 and 20 images." });
      }
      let totalImageBytes = 0;
      for (let index = 0; index < rawImages.length; index += 1) {
        const imageInput = rawImages[index];
        const match = typeof imageInput?.dataUrl === "string" ? imageInput.dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        if (!match) { await recordImageValidationFailure("CHAT_IMAGE_INVALID"); return res.status(400).json({ success: false, code: "CHAT_IMAGE_INVALID", message: "Upload valid JPEG, PNG, WEBP or GIF images." }); }
        const imageBytes = Buffer.from(match[2], "base64");
        if (!imageBytes.length || imageBytes.toString("base64") !== match[2]) { await recordImageValidationFailure("CHAT_IMAGE_INVALID", match[1]); return res.status(400).json({ success: false, code: "CHAT_IMAGE_INVALID", message: "Image data is malformed." }); }
        if (imageBytes.length > MAX_IMAGE_BYTES) { await recordImageValidationFailure("CHAT_IMAGE_TOO_LARGE", match[1]); return res.status(413).json({ success: false, code: "CHAT_IMAGE_TOO_LARGE", message: "Each image must be 5 MB or smaller." }); }
        totalImageBytes += imageBytes.length;
        if (totalImageBytes > MAX_TOTAL_IMAGE_BYTES) { await recordImageValidationFailure("CHAT_IMAGES_TOTAL_TOO_LARGE", match[1]); return res.status(413).json({ success: false, code: "CHAT_IMAGES_TOTAL_TOO_LARGE", message: "All attached images together must be 40 MB or smaller." }); }
        const signatureMatches = match[1] === "image/jpeg" ? imageBytes[0] === 0xff && imageBytes[1] === 0xd8 && imageBytes[2] === 0xff
          : match[1] === "image/png" ? imageBytes.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))
          : match[1] === "image/gif" ? ["GIF87a","GIF89a"].includes(imageBytes.subarray(0,6).toString("ascii"))
          : imageBytes.subarray(0,4).toString("ascii")==="RIFF" && imageBytes.subarray(8,12).toString("ascii")==="WEBP";
        if (!signatureMatches) { await recordImageValidationFailure("CHAT_IMAGE_TYPE_MISMATCH", match[1]); return res.status(400).json({ success: false, code: "CHAT_IMAGE_TYPE_MISMATCH", message: "Image content does not match its declared file type." }); }
        images.push({ mimeType: match[1], data: match[2], fileName: String(imageInput.fileName || `image-${index+1}`).replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120), sizeBytes: imageBytes.length });
      }
      if ((!message && images.length === 0) || message.length > 4000) {
        return res.status(400).json({ success: false, code: "CHAT_MESSAGE_INVALID", message: "Enter a message or attach an image. Messages must not exceed 4000 characters." });
      }
      const responseLanguage = req.body?.responseLanguage ?? "auto";
      if (!["auto", "en", "mr", "hi"].includes(responseLanguage)) {
        return res.status(400).json({ success: false, code: "CHAT_LANGUAGE_INVALID", message: "Supported response languages are auto, en, mr and hi." });
      }
      if (req.body?.conversationId !== undefined && req.body?.conversationId !== null) {
        const conversationId = Number(req.body.conversationId);
        if (!Number.isSafeInteger(conversationId) || conversationId < 1) {
          return res.status(400).json({ success: false, code: "CONVERSATION_ID_INVALID", message: "Invalid conversation ID." });
        }
      }
      const progressId = String(req.body?.progressId || "");
      const canReportProgress = progressService && /^[0-9a-f-]{36}$/i.test(progressId);
      const audit = async (action, outcome, details = {}) => {
        if (!activityService?.record) return;
        try {
          await activityService.record({
            actorUserId,
            actorType: ["ai.chat.prompt.submitted", "ai.chat.profile.selected", "ai.chat.image.received", "ai.chat.image.validated"].includes(action) ? "USER" : "AI",
            module: "AI",
            action,
            entityType: "chat_request",
            entityId: req.body?.conversationId ?? null,
            outcome,
            requestId,
            durationMs: details.durationMs ?? null,
            details,
          });
        } catch { /* audit must not affect Chat AI response */ }
      };
      let aiResponseGenerated = false;
      const requestStartedAt = Date.now();
      try {
        await audit("ai.chat.prompt.submitted", "SUCCESS", {
          prompt: message || (images.length ? "[Images attached]" : ""),
          responseLanguage,
          conversationId: req.body?.conversationId ?? null,
        });
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.received", "SUCCESS", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes });
          await audit("ai.chat.image.validated", "SUCCESS", { inputType: "image", imageIndex: index + 1, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes, maxSizeBytes: MAX_IMAGE_BYTES });
        }
        let effectiveProfileId = req.body?.profileId ?? null;
        let conversationMessages = req.body?.conversationMessages ?? [];
        if (chatDataService && req.body?.conversationId) {
          const storedConversation = await chatDataService.getConversation(req.auth.userId, req.body.conversationId);
          const storedProfileId = storedConversation.conversation?.profile_id ?? null;
          if (req.body?.profileId !== undefined && (req.body.profileId ? Number(req.body.profileId) : null) !== storedProfileId) {
            return res.status(409).json({
              success: false,
              code: "CONVERSATION_PROFILE_MISMATCH",
              message: "This conversation is linked to a different AI Profile. Start a new conversation to change profiles.",
            });
          }
          effectiveProfileId = storedProfileId;
          // Prefer server-owned history over client-supplied context. Bound both
          // turn count and message size before sending context to a model provider.
          conversationMessages = storedConversation.messages
            .filter((item) => item?.role === "user" || item?.role === "assistant")
            .filter((item) => typeof item?.content === "string" && item.content.trim())
            .slice(-20)
            .map((item) => ({ role: item.role, content: item.content.slice(-8000) }));
        }
        const selectedProfile = chatDataService && effectiveProfileId
          ? await chatDataService.getProfile(req.auth?.userId, effectiveProfileId)
          : null;
        if (selectedProfile) await audit("ai.chat.profile.selected", "SUCCESS", {
          profileId: selectedProfile.id,
          provider: selectedProfile.provider_slug || null,
          model: selectedProfile.model || null,
        });
        if (canReportProgress) await progressService.update(progressId, { progress: 3, stage: "Preparing request", status: "running", ownerUserId: req.auth?.userId });
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.analysis_started", "STARTED", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes });
        }
        const data = images.length
          ? await mainAIService.generate({
            message,
            images,
            conversationMessages,
            responseLanguage,
            maxOutputTokens: req.body?.maxOutputTokens,
            thinkingLevel: req.body?.thinkingLevel,
            mode: "main",
            onProgress: canReportProgress ? (update) => progressService.update(progressId, update) : undefined,
            chatAIActivity: true,
            actorUserId,
            requestId,
          })
          : chatAIUtilityService
          ? (await chatAIUtilityService.execute({
            scope: AI_UTILITY_SCOPES.CHAT,
            utilityKey: "intent-understanding",
            actor: req.auth,
            input: message,
            conversationMessages,
            responseLanguage,
            onProgress: canReportProgress ? (update) => progressService.update(progressId, { ...update, ownerUserId: req.auth?.userId }) : undefined,
            profileInstructions: selectedProfile?.system_instructions || "",
            preferredProviderId: selectedProfile?.provider_slug || null,
            preferredModelKey: selectedProfile?.model || null,
            requestId,
          })).result
          : await mainAIService.generate({
          message: req.body?.message,
          conversationMessages,
          responseLanguage: req.body?.responseLanguage ?? "auto",
          maxOutputTokens: req.body?.maxOutputTokens,
          thinkingLevel: req.body?.thinkingLevel,
          mode: req.body?.mode ?? "main",
          onProgress: canReportProgress ? (update) => progressService.update(progressId, update) : undefined,
          chatAIActivity: true,
          actorUserId,
          requestId,
        });
        aiResponseGenerated = true;
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.analysis_completed", "SUCCESS", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        }
        if (data?.provider || data?.model) await audit("ai.provider.model.used", "SUCCESS", {
          provider: data.provider ?? null,
          model: data.model ?? null,
          conversationId: req.body?.conversationId ?? null,
        });
        await audit("ai.chat.response.generated", "SUCCESS", {
          response: data?.reply ?? data?.response ?? "",
          provider: data?.provider ?? null,
          model: data?.model ?? null,
          usage: data?.usage ?? null,
          durationMs: Date.now() - requestStartedAt,
          conversationId: req.body?.conversationId ?? null,
        });
        if (chatDataService && req.auth?.userId && req.body?.conversationId) {
          await chatDataService.appendTurn({
            userId: req.auth.userId,
            conversationId: req.body.conversationId,
            profileId: effectiveProfileId,
            userMessage: `${message}${images.length ? `${message ? "\n" : ""}[Images attached: ${images.map((item) => item.fileName).join(", ")}]` : ""}`,
            assistant: data,
          });
        }
        if (canReportProgress) await progressService.complete(progressId);
        return res.status(200).json({ success: true, message: "Main AI response generated successfully.", data });
      } catch (error) {
        if (images.length && !aiResponseGenerated) {
          for (const [index, imageItem] of images.entries()) {
            await audit("ai.chat.image.analysis_failed", "FAILURE", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, code: error?.code || "AI_IMAGE_ANALYSIS_FAILED" });
          }
        }
        await audit(aiResponseGenerated ? "ai.chat.response.persistence_failed" : "ai.chat.response.failed", "FAILURE", { code: error?.code || "AI_REQUEST_FAILED", statusCode: error?.statusCode ?? null, durationMs: Date.now() - requestStartedAt, message: error?.message || "Chat AI request failed." });
        if (canReportProgress) {
          try { await progressService.fail(progressId, error?.message || "AI request failed."); } catch { /* progress reporting must not mask the AI error */ }
        }
        const status = Number(error?.statusCode);
        const safeStatus = status >= 400 && status <= 599 ? status : 502;
        return res.status(safeStatus).json({ success: false, message: error?.message || "Main AI could not complete the request.", code: error?.code || "AI_REQUEST_FAILED", requestId: req.requestId || null });
      }
    },
  });
}
