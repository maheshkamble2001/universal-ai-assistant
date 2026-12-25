import { AI_UTILITY_SCOPES } from "../../ai-utilities/domain/utilityCatalog.js";
import fs from "node:fs/promises";
import path from "node:path";
import { resolveChatStorageAttachments } from "../application/resolveChatStorageAttachments.js";
import { processChatDocuments } from "../application/processChatDocuments.js";
import { processChatHtmlDocuments } from "../application/processChatHtmlDocuments.js";
import { processChatEbook } from "../application/processChatEbook.js";
import { processChatMhtml } from "../application/processChatMhtml.js";
import { processChatEmail } from "../application/processChatEmail.js";
import { processChatMbox } from "../application/processChatMbox.js";
import { processChatOutlookMsg } from "../application/processChatOutlookMsg.js";
import { processChatOutlookPst } from "../application/processChatOutlookPst.js";
import { processChatEmailAttachments } from "../application/processChatEmailAttachments.js";
import { processChatSpreadsheets } from "../application/processChatSpreadsheets.js";
import { processChatStructuredData } from "../application/processChatStructuredData.js";
import { processChatDeveloperFiles } from "../application/processChatDeveloperFiles.js";
import { processChatDeveloperProjects } from "../application/processChatDeveloperProjects.js";
import { persistGeneratedChatFiles } from "../application/persistGeneratedChatFiles.js";
import { processChatVideo } from "../application/processChatVideo.js";
import { analyzeChatVideo } from "../application/analyzeChatVideo.js";
import { processChatAudio } from "../application/processChatAudio.js";
import { transcribeChatAudio } from "../application/transcribeChatAudio.js";
import { processChatWebsite, analyzeChatWebsite } from "../application/processChatWebsite.js";
import { parseChatPresentation, extractChatPresentation } from "../application/processChatPresentation.js";
import { processChatImages } from "../application/processChatImages.js";
import { classifyUniversalChatRequest } from "../services/universalInputIntake.js";
import { MAX_CHAT_MESSAGE_CHARS } from "../application/tokenBudgetPolicy.js";


const MAX_EXTRACTED_CHARS = 100_000;

export function createMainAIController({ mainAIService, chatAIUtilityService = null, progressService = null, chatDataService = null, activityService = null, serverStorageRoot = null, providerManager = null, repositoryArchiveUnderstandingService = null, githubRepositoryRuntime = null } = {}) {
  if (!mainAIService || typeof mainAIService.generate !== "function") {
    throw new TypeError("Main AI service is required.");
  }

  return Object.freeze({
    async transcribeAudio(req, res) {
      if (typeof mainAIService.transcribeAudio !== "function") {
        return res.status(503).json({
          success: false,
          code: "AI_AUDIO_TRANSCRIPTION_UNAVAILABLE",
          message: "Voice transcription is not configured.",
        });
      }
      const responseLanguage = req.body?.responseLanguage ?? "auto";
      if (!["auto", "en", "mr", "hi"].includes(responseLanguage)) {
        return res.status(400).json({
          success: false,
          code: "CHAT_LANGUAGE_INVALID",
          message: "Supported response languages are auto, en, mr and hi.",
        });
      }
      const actorUserId = req.auth?.userId ?? null;
      const requestId = req.requestId || req.id || req.headers?.["x-request-id"] || null;
      const recordAudioEvent = async (action, outcome, details = {}) => {
        try {
          await activityService?.record?.({
            actorUserId,
            actorType: ["ai.chat.audio.received", "ai.chat.audio.validated"].includes(action) ? "USER" : "AI",
            module: "AI",
            action,
            entityType: "voice_transcription",
            outcome,
            requestId,
            details,
          });
        } catch { /* voice transcription audit must never interrupt the request */ }
      };
      try {
        const audio = await processChatAudio({
          rawAudio: req.body?.audio,
          canTranscribe: true,
          recordEvent: recordAudioEvent,
        });
        if (!audio) {
          return res.status(400).json({
            success: false,
            code: "CHAT_AUDIO_REQUIRED",
            message: "Record or provide an audio clip to transcribe.",
          });
        }
        const result = await transcribeChatAudio({
          audio,
          mainAIService,
          responseLanguage,
          recordEvent: recordAudioEvent,
        });
        return res.status(200).json({ success: true, data: { transcript: result.transcript } });
      } catch (error) {
        const status = Number(error?.statusCode);
        return res.status(status >= 400 && status <= 599 ? status : 502).json({
          success: false,
          code: error?.code || "AI_AUDIO_TRANSCRIPTION_FAILED",
          message: error?.message || "Voice input could not be transcribed.",
          ...(requestId ? { requestId } : {}),
        });
      }
    },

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
        if (!data) {
          console.warn("[Aether AI Progress] Progress record not found", JSON.stringify({
            requestId: req.requestId || req.id || req.headers?.["x-request-id"] || null,
            progressId,
            statusCode: 404,
          }));
          return res.status(404).json({ success: false, code: "AI_PROGRESS_NOT_FOUND", message: "Progress was not found or has expired." });
        }
        return res.status(200).json({ success: true, data });
      } catch (error) {
        console.error("[Aether AI Progress] Progress lookup failed", JSON.stringify({
          requestId: req.requestId || req.id || req.headers?.["x-request-id"] || null,
          progressId,
          errorName: String(error?.name || "Error").slice(0, 100),
          errorCode: String(error?.code || "AI_PROGRESS_UNAVAILABLE").slice(0, 120),
        }));
        return res.status(503).json({ success: false, code: "AI_PROGRESS_UNAVAILABLE", message: "AI progress is temporarily unavailable." });
      }
    },

    async listGitHubRepositories(req, res) {
      if (!githubRepositoryRuntime?.enabled || typeof githubRepositoryRuntime.listRepositories !== "function") {
        return res.status(503).json({
          success: false,
          code: "GITHUB_REPOSITORY_UNAVAILABLE",
          message: "GitHub repository reading is not configured on this server.",
        });
      }
      const page = Number(req.query?.page ?? 1);
      const perPage = Number(req.query?.perPage ?? 100);
      if (!Number.isSafeInteger(page) || page < 1
        || !Number.isSafeInteger(perPage) || perPage < 1 || perPage > 100) {
        return res.status(400).json({
          success: false,
          code: "GITHUB_REPOSITORY_PAGINATION_INVALID",
          message: "Repository page must be a positive integer and perPage must be between 1 and 100.",
        });
      }
      try {
        const result = await githubRepositoryRuntime.listRepositories({ page, perPage });
        try {
          await activityService?.record?.({
            actorUserId: req.auth?.userId,
            actorType: "USER",
            module: "AI",
            action: "ai.chat.github_repository.listed",
            entityType: "github_repository",
            outcome: "SUCCESS",
            requestId: req.requestId || null,
            details: { repositoryCount: result.repositories.length, page, perPage },
          });
        } catch { /* audit failures must not change repository listing results */ }
        return res.status(200).json({ success: true, data: result });
      } catch (error) {
        const status = Number(error?.statusCode);
        const safeStatus = status >= 400 && status <= 499 ? status : 502;
        return res.status(safeStatus).json({
          success: false,
          code: error?.code || "GITHUB_REPOSITORY_LIST_FAILED",
          message: safeStatus < 500 ? error.message : "GitHub repositories could not be listed.",
        });
      }
    },

    async listGitHubRepositoryBranches(req, res) {
      if (!githubRepositoryRuntime?.enabled || typeof githubRepositoryRuntime.listBranches !== "function") {
        return res.status(503).json({
          success: false,
          code: "GITHUB_REPOSITORY_UNAVAILABLE",
          message: "GitHub repository reading is not configured on this server.",
        });
      }
      const owner = typeof req.query?.owner === "string" ? req.query.owner.trim() : "";
      const repo = typeof req.query?.repo === "string" ? req.query.repo.trim() : "";
      if (!owner || !repo) {
        return res.status(400).json({
          success: false,
          code: "GITHUB_REPOSITORY_SELECTOR_REQUIRED",
          message: "Repository owner and repository name are required.",
        });
      }
      try {
        const page = req.query?.page === undefined ? 1 : Number(req.query.page);
        const perPage = req.query?.perPage === undefined ? 100 : Number(req.query.perPage);
        if (!Number.isSafeInteger(page) || page < 1
          || !Number.isSafeInteger(perPage) || perPage < 1 || perPage > 100) {
          return res.status(400).json({
            success: false,
            code: "GITHUB_BRANCH_PAGINATION_INVALID",
            message: "Branch page must be a positive integer and perPage must be between 1 and 100.",
          });
        }
        const branchPage = await githubRepositoryRuntime.listBranches({ owner, repo, page, perPage });
        try {
          await activityService?.record?.({
            actorUserId: req.auth?.userId,
            actorType: "USER",
            module: "AI",
            action: "ai.chat.github_repository.branches_listed",
            entityType: "github_repository",
            outcome: "SUCCESS",
            requestId: req.requestId || null,
            details: { repository: `${owner}/${repo}`, branchCount: branchPage.branches.length, page, perPage },
          });
        } catch { /* audit failures must not change branch listing results */ }
        return res.status(200).json({ success: true, data: { owner, repo, ...branchPage } });
      } catch (error) {
        const status = Number(error?.statusCode);
        const safeStatus = status >= 400 && status <= 499 ? status : 502;
        return res.status(safeStatus).json({
          success: false,
          code: error?.code || "GITHUB_BRANCH_LIST_FAILED",
          message: safeStatus < 500 ? error.message : "GitHub repository branches could not be listed.",
        });
      }
    },

    async readGitHubRepository(req, res) {
      if (!githubRepositoryRuntime?.enabled || typeof githubRepositoryRuntime.readRepository !== "function") {
        return res.status(503).json({
          success: false,
          code: "GITHUB_REPOSITORY_UNAVAILABLE",
          message: "GitHub repository reading is not configured on this server.",
        });
      }
      const owner = typeof req.body?.owner === "string" ? req.body.owner.trim() : "";
      const repo = typeof req.body?.repo === "string" ? req.body.repo.trim() : "";
      if (!owner || !repo) {
        return res.status(400).json({
          success: false,
          code: "GITHUB_REPOSITORY_SELECTOR_REQUIRED",
          message: "Repository owner and repository name are required.",
        });
      }
      try {
        const data = await githubRepositoryRuntime.readRepository({
          owner,
          repo,
          ref: req.body?.ref,
          path: req.body?.path,
        });
        try {
          await activityService?.record?.({
            actorUserId: req.auth?.userId,
            actorType: "USER",
            module: "AI",
            action: "ai.chat.github_repository.read",
            entityType: "github_repository",
            outcome: "SUCCESS",
            requestId: req.requestId || null,
            details: {
              repository: data.repository?.full_name || `${owner}/${repo}`,
              ref: data.ref,
              includedFiles: data.summary?.includedFiles || 0,
              skippedFiles: data.summary?.skippedFiles || 0,
            },
          });
        } catch { /* audit failures must not change repository read results */ }
        return res.status(200).json({ success: true, data });
      } catch (error) {
        const status = Number(error?.statusCode);
        const safeStatus = status >= 400 && status <= 499 ? status : 502;
        return res.status(safeStatus).json({
          success: false,
          code: error?.code || "GITHUB_REPOSITORY_READ_FAILED",
          message: safeStatus < 500
            ? error.message
            : "GitHub repository content could not be read.",
        });
      }
    },

    async chat(req, res) {
      let message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
      const actorUserId = req.auth?.userId ?? null;
      const requestId = req.requestId || req.id || req.headers?.["x-request-id"] || null;
      const requestStartedAt = Date.now();
      console.info("[Aether Chat API] Request received", JSON.stringify({
        requestId,
        route: "POST /api/ai/chat",
        method: req.method,
        hasMessage: Boolean(message),
        messageLength: message.length,
        attachmentFields: ["images", "documents", "htmlDocuments", "ebook", "mhtml", "email", "outlookMsg", "mbox", "spreadsheets", "structuredData", "presentation", "developerProjects", "developerFiles", "audio", "video", "website", "storageAttachments"]
          .filter((field) => req.body?.[field] !== undefined),
      }));
      res.once("finish", () => {
        console.info("[Aether Chat API] Request completed", JSON.stringify({
          requestId,
          route: "POST /api/ai/chat",
          statusCode: res.statusCode,
          durationMs: Date.now() - requestStartedAt,
        }));
      });
      const inputInventory = classifyUniversalChatRequest(req.body || {});
      const storageReferences = req.body?.storageAttachments;
      let persistedUserMessage = null;
      let turnCompleted = false;
      if (chatDataService && actorUserId && req.body?.conversationId) {
        const fileNames = [];
        for (const [field, value] of Object.entries(req.body || {})) {
          if (["images", "documents", "htmlDocuments", "spreadsheets", "structuredData", "developerProjects", "developerFiles"].includes(field) && Array.isArray(value)) {
            for (const item of value) if (item?.fileName) fileNames.push(String(item.fileName).slice(0, 180));
          } else if (value && typeof value === "object" && typeof value.fileName === "string") {
            fileNames.push(value.fileName.slice(0, 180));
          }
        }
        const initialContent = [message, ...[...new Set(fileNames)].map((name) => `[Attachment: ${name}]`)].filter(Boolean).join("\n");
        try {
          persistedUserMessage = await chatDataService.beginTurn({
            userId: actorUserId,
            conversationId: req.body.conversationId,
            profileId: req.body?.profileId ?? null,
            userMessage: initialContent,
            attachments: Array.isArray(storageReferences) ? storageReferences : [],
            idempotencyKey: req.body?.idempotencyKey || requestId,
            retryOfMessageId: req.body?.retryOfMessageId ?? null,
            retryAttempt: req.body?.retryAttempt === true,
          });
          if (persistedUserMessage?.duplicateRequest) {
            if (persistedUserMessage.existingAssistant) {
              const previousAssistant = persistedUserMessage.existingAssistant;
              return res.status(200).json({
                success: true,
                message: "The previous Chat AI request was already completed.",
                duplicate: true,
                data: {
                  reply: previousAssistant.content,
                  provider: previousAssistant.provider ?? null,
                  model: previousAssistant.model ?? null,
                  generatedFiles: Array.isArray(previousAssistant.attachments) ? previousAssistant.attachments : [],
                },
                userMessageId: persistedUserMessage.id,
              });
            }
            return res.status(409).json({
              success: false,
              code: "CHAT_REQUEST_ALREADY_IN_PROGRESS",
              message: "This Chat AI request is already being processed.",
              userMessageId: persistedUserMessage.id,
            });
          }
          res.once("finish", () => {
            if (Number(res.statusCode) >= 400 && !turnCompleted && persistedUserMessage?.id) {
              void chatDataService.failTurn({
                userId: actorUserId,
                conversationId: req.body.conversationId,
                userMessageId: persistedUserMessage.id,
                error: `Chat request validation or processing failed (HTTP ${res.statusCode}).`,
              }).catch((persistenceError) => console.error("Unable to persist failed Chat AI request status.", persistenceError));
            }
          });
        } catch (persistenceError) {
          const status = Number(persistenceError?.statusCode);
          return res.status(status >= 400 && status <= 599 ? status : 500).json({
            success: false,
            code: persistenceError?.code || "CHAT_MESSAGE_PERSISTENCE_FAILED",
            message: persistenceError?.message || "Unable to persist this chat message.",
          });
        }
      }
      if (storageReferences !== undefined) {
        try {
          await resolveChatStorageAttachments({
            storageReferences,
            actorUserId,
            providerManager,
            requestBody: req.body,
            activityService,
            requestId,
          });
        } catch (error) {
          const status = Number(error?.statusCode);
          return res.status(status >= 400 && status <= 599 ? status : 400).json({
            success: false,
            code: error?.code || "CHAT_STORAGE_ATTACHMENT_RESOLUTION_FAILED",
            message: error?.message || "Chat attachments could not be loaded from Storage.",
          });
        }
      }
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
      const recordDocumentEvent = async (action, outcome, details = {}) => {
        try {
          await activityService?.record?.({
            actorUserId, actorType: ["ai.chat.document.received", "ai.chat.document.validated"].includes(action) ? "USER" : "AI",
            module: "AI", action, entityType: "chat_request", outcome, requestId, details,
          });
        } catch { /* document audit must never interrupt Chat AI */ }
      };
      let documents = [];
      let totalDocumentBytes = 0, totalExtractedChars = 0;
      try {
        const processedDocuments = await processChatDocuments({
          rawDocuments: req.body?.documents,
          documentsProvided: req.body?.documents !== undefined,
          recordEvent: recordDocumentEvent,
        });
        documents = processedDocuments.documents;
        totalDocumentBytes = processedDocuments.totalDocumentBytes;
        totalExtractedChars = processedDocuments.totalExtractedChars;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_DOCUMENT_EXTRACTION_FAILED",
          message: error?.message || "Unable to extract text from this document.",
        });
      }
      const recordHtmlDocumentEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.html_document.received", "ai.chat.html_document.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* HTML document audit must never interrupt Chat AI */ }
      };
      let htmlDocuments = [];
      let totalHtmlDocumentBytes = 0;
      try {
        const processedHtml = await processChatHtmlDocuments({
          rawHtmlDocuments: req.body?.htmlDocuments,
          documentsProvided: req.body?.htmlDocuments !== undefined,
          recordEvent: recordHtmlDocumentEvent,
        });
        htmlDocuments = processedHtml.htmlDocuments;
        totalHtmlDocumentBytes = processedHtml.totalHtmlDocumentBytes;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_HTML_DOCUMENT_EXTRACTION_FAILED",
          message: error?.message || "Unable to extract text from this HTML document.",
        });
      }
      const recordEbookEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.ebook.received", "ai.chat.ebook.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* eBook audit must never interrupt Chat AI */ }
      };
      let ebook = null;
      try {
        const processedEbook = await processChatEbook({
          rawEbook: req.body?.ebook,
          recordEvent: recordEbookEvent,
        });
        ebook = processedEbook.ebook;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_EPUB_EXTRACTION_FAILED",
          message: error?.message || "Unable to extract this EPUB eBook.",
        });
      }
      const recordMhtmlEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.mhtml.received", "ai.chat.mhtml.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* MHTML audit must never interrupt Chat AI */ }
      };
      let mhtml = null;
      try {
        const processedMhtml = await processChatMhtml({
          rawMhtml: req.body?.mhtml,
          recordEvent: recordMhtmlEvent,
        });
        mhtml = processedMhtml.mhtml;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_MHTML_EXTRACTION_FAILED",
          message: error?.message || "Unable to extract this MHTML web archive.",
        });
      }
      const recordEmailEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: action.endsWith(".received") || action.endsWith(".validated") ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* email audit must never interrupt Chat AI */ }
      };
      let email = null;
      try {
        const processedEmail = await processChatEmail({
          rawEmail: req.body?.email,
          totalExtractedChars,
          recordEvent: recordEmailEvent,
        });
        email = processedEmail.email;
        totalExtractedChars = processedEmail.totalExtractedChars;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_EML_EXTRACTION_FAILED",
          message: error?.message || "Unable to extract this email message.",
        });
      }
      const recordMboxEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: action.endsWith(".received") || action.endsWith(".validated") ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* MBOX audit must never interrupt Chat AI */ }
      };
      let mbox = null;
      try {
        const processedMbox = await processChatMbox({
          rawMbox: req.body?.mbox,
          totalExtractedChars,
          recordEvent: recordMboxEvent,
        });
        mbox = processedMbox.mbox;
        totalExtractedChars = processedMbox.totalExtractedChars;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_MBOX_EXTRACTION_FAILED",
          message: error?.message || "Unable to extract this MBOX mailbox.",
        });
      }
      const recordOutlookMsgEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: action.endsWith(".received") || action.endsWith(".validated") ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* Outlook MSG audit must never interrupt Chat AI */ }
      };
      let outlookMsg = null;
      try {
        const processedOutlookMsg = await processChatOutlookMsg({
          rawOutlookMsg: req.body?.outlookMsg,
          totalExtractedChars,
          recordEvent: recordOutlookMsgEvent,
        });
        outlookMsg = processedOutlookMsg.outlookMsg;
        totalExtractedChars = processedOutlookMsg.totalExtractedChars;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_MSG_EXTRACTION_FAILED",
          message: error?.message || "Unable to extract this Outlook MSG email.",
        });
      }
      const recordPstEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: action.endsWith(".received") || action.endsWith(".validated") ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* PST archive audit must never interrupt Chat AI */ }
      };
      const recordEmailAttachmentEvent = async (sourceType, action, outcome, details = {}) => {
        const prefix = sourceType === "outlook_msg" ? "ai.chat.outlook_msg.attachment." : sourceType === "pst" ? "ai.chat.pst.attachment." : sourceType === "mbox" ? "ai.chat.mbox.attachment." : "ai.chat.email.attachment.";
        const writer = sourceType === "outlook_msg" ? recordOutlookMsgEvent : sourceType === "pst" ? recordPstEvent : sourceType === "mbox" ? recordMboxEvent : recordEmailEvent;
        await writer(prefix + action, outcome, details);
      };
      let pst = null;
      try {
        const processedPst = await processChatOutlookPst({
          rawPst: req.body?.pst,
          totalExtractedChars,
          recordEvent: recordPstEvent,
        });
        pst = processedPst.pst;
        totalExtractedChars = processedPst.totalExtractedChars;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_PST_EXTRACTION_FAILED",
          message: error?.message || "Unable to extract this Outlook PST mailbox.",
        });
      }
      const recordSpreadsheetEvent = async (action, outcome, details = {}) => {
        try {
          await activityService?.record?.({
            actorUserId, actorType: ["ai.chat.spreadsheet.received", "ai.chat.spreadsheet.validated"].includes(action) ? "USER" : "AI",
            module: "AI", action, entityType: "chat_request", outcome, requestId, details,
          });
        } catch { /* spreadsheet audit must never interrupt Chat AI */ }
      };
      let spreadsheets = [];
      let totalSpreadsheetBytes = 0;
      try {
        const processedSpreadsheets = await processChatSpreadsheets({
          rawSpreadsheets: req.body?.spreadsheets,
          spreadsheetsProvided: req.body?.spreadsheets !== undefined,
          totalExtractedChars,
          recordEvent: recordSpreadsheetEvent,
        });
        spreadsheets = processedSpreadsheets.spreadsheets;
        totalSpreadsheetBytes = processedSpreadsheets.totalSpreadsheetBytes;
        totalExtractedChars = processedSpreadsheets.totalExtractedChars;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_SPREADSHEET_EXTRACTION_FAILED",
          message: error?.message || "Unable to read this spreadsheet.",
        });
      }
      let structuredData = [];
      let totalStructuredDataBytes = 0;
      try {
        const processedStructuredData = await processChatStructuredData({
          rawStructuredData: req.body?.structuredData,
          structuredDataProvided: req.body?.structuredData !== undefined,
          totalExtractedChars,
          recordEvent: async (action, outcome, details = {}) => {
            try {
              await activityService?.record?.({
                actorUserId,
                actorType: ["ai.chat.structured_data.received", "ai.chat.structured_data.validated"].includes(action) ? "USER" : "AI",
                module: "AI", action, entityType: "chat_request", outcome, requestId, details,
              });
            } catch { /* structured-data logs must never interrupt Chat AI */ }
          },
        });
        structuredData = processedStructuredData.structuredData;
        totalStructuredDataBytes = processedStructuredData.totalStructuredDataBytes;
        totalExtractedChars = processedStructuredData.totalExtractedChars;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_STRUCTURED_DATA_PARSE_FAILED",
          message: error?.message || "Unable to parse this JSON/XML file.",
        });
      }
      const recordDeveloperEvent = async (action, outcome, details = {}) => {
        try {
          await activityService?.record?.({ actorUserId, actorType: ["ai.chat.developer_project.received", "ai.chat.developer_project.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details });
        } catch { /* developer-project logs must not block Chat AI */ }
      };
      let developerFiles = [];
      let totalDeveloperFileBytes = 0;
      try {
        const processedDeveloperFiles = await processChatDeveloperFiles({
          rawDeveloperFiles: req.body?.developerFiles,
          developerFilesProvided: req.body?.developerFiles !== undefined,
          totalExtractedChars,
          recordEvent: async (action, outcome, details = {}) => {
            try {
              await activityService?.record?.({
                actorUserId,
                actorType: ["ai.chat.developer_file.received", "ai.chat.developer_file.validated"].includes(action) ? "USER" : "AI",
                module: "AI", action, entityType: "chat_request", outcome, requestId, details,
              });
            } catch { /* developer-file logs must not block Chat AI */ }
          },
        });
        developerFiles = processedDeveloperFiles.developerFiles;
        totalDeveloperFileBytes = processedDeveloperFiles.totalDeveloperFileBytes;
        totalExtractedChars = processedDeveloperFiles.totalExtractedChars;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_DEVELOPER_FILE_EXTRACTION_FAILED",
          message: error?.message || "Unable to read this developer file as UTF-8 text.",
        });
      }
      let developerProjects = [];
      let totalDeveloperProjectBytes = 0;
      try {
        const processedDeveloperProjects = await processChatDeveloperProjects({
          rawDeveloperProjects: req.body?.developerProjects,
          developerProjectsProvided: req.body?.developerProjects !== undefined,
          totalExtractedChars,
          recordEvent: recordDeveloperEvent,
          repositoryArchiveUnderstandingService,
        });
        developerProjects = processedDeveloperProjects.developerProjects;
        totalDeveloperProjectBytes = processedDeveloperProjects.totalDeveloperProjectBytes;
        totalExtractedChars = processedDeveloperProjects.totalExtractedChars;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_DEVELOPER_PROJECT_EXTRACTION_FAILED",
          message: error?.message || "Unable to analyze this project ZIP.",
        });
      }
      let presentation = null;
      const recordPresentationEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.presentation.received", "ai.chat.presentation.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* presentation logs must never interrupt Chat AI */ }
      };
      try {
        presentation = await parseChatPresentation({
          rawPresentation: req.body?.presentation,
          recordEvent: recordPresentationEvent,
        });
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_PRESENTATION_TYPE_INVALID",
          message: error?.message || "Upload a valid PPTX presentation file. Legacy PPT files are not supported yet.",
        });
      }
      let audio = null;
      let audioTranscription = null;
      let audioTranscriptDocument = null;
      const recordAudioEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.audio.received", "ai.chat.audio.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* audio logs must not interrupt Chat AI */ }
      };
      try {
        audio = await processChatAudio({
          rawAudio: req.body?.audio,
          canTranscribe: typeof mainAIService.transcribeAudio === "function",
          recordEvent: recordAudioEvent,
        });
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_AUDIO_TYPE_INVALID",
          message: error?.message || "Upload a supported audio file: WEBM, MP4, MP3, WAV, OGG, AAC or FLAC.",
        });
      }
      let website = null;
      let websiteAnalysisDocument = null;
      const recordWebsiteEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.website.received", "ai.chat.website.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* website logs must not interrupt Chat AI */ }
      };
      try {
        website = await processChatWebsite({
          rawWebsiteUrl: req.body?.websiteUrl,
          recordEvent: recordWebsiteEvent,
        });
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_WEBSITE_URL_INVALID",
          message: error?.message || "Enter a valid public HTTPS website URL (maximum 2048 characters). Private or local addresses are not supported.",
        });
      }
      const rawVideo = req.body?.video;
      let video = null;
      let videoAnalysisDocument = null;
      const recordVideoEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.video.received", "ai.chat.video.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* video logs must not interrupt Chat AI */ }
      };
      try {
        video = await processChatVideo({
          rawVideo,
          canAnalyze: typeof mainAIService.analyzeVideo === "function",
          recordEvent: recordVideoEvent,
        });
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_VIDEO_TYPE_INVALID",
          message: error?.message || "Upload a supported MP4, WEBM, MOV, AVI or MKV video.",
        });
      }
      if (pst) documents.push({ fileName: pst.fileName, mimeType: pst.mimeType, text: pst.text, inputType: "pst" });
      if (mbox) documents.push({ fileName: mbox.fileName, mimeType: mbox.mimeType, text: mbox.text, inputType: "mbox" });
      const maxEmailAttachmentDocuments = Math.max(0, 22 - documents.length - htmlDocuments.length - Number(Boolean(ebook)) - Number(Boolean(mhtml)) - Number(Boolean(email)) - Number(Boolean(outlookMsg)) - spreadsheets.length - structuredData.length - Number(Boolean(presentation)) - developerProjects.length - developerFiles.length - Number(Boolean(audio)) - Number(Boolean(video)) - Number(Boolean(website)));
      const emailAttachmentInputs = [
        ...(email?.metrics?.attachments || []).map((item) => ({ ...item, sourceType: "email" })),
        ...(outlookMsg?.metrics?.attachments || []).map((item) => ({ ...item, sourceType: "outlook_msg" })),
        ...(pst?.metrics?.attachments || []).map((item) => ({ ...item, sourceType: "pst" })),
        ...(mbox?.metrics?.attachments || []).map((item) => ({ ...item, sourceType: "mbox" })),
      ].slice(0, 10);
      const processedEmailAttachments = await processChatEmailAttachments({
        attachments: emailAttachmentInputs,
        maxDocuments: maxEmailAttachmentDocuments,
        totalExtractedChars,
        recordEvent: async (sourceType, action, outcome, details = {}) => {
          const prefix = sourceType === "outlook_msg" ? "ai.chat.outlook_msg.attachment." : sourceType === "pst" ? "ai.chat.pst.attachment." : sourceType === "mbox" ? "ai.chat.mbox.attachment." : "ai.chat.email.attachment.";
          const writer = sourceType === "outlook_msg" ? recordOutlookMsgEvent : sourceType === "pst" ? recordPstEvent : sourceType === "mbox" ? recordMboxEvent : recordEmailEvent;
          await writer(prefix + action, outcome, details);
        },
      });
      const {
        emailAttachmentDocuments,
        emailAttachmentImages,
        emailAttachmentRecords,
        emailAttachmentTextCharacters,
      } = processedEmailAttachments;
      const rawImages = Array.isArray(req.body?.images) ? req.body.images : req.body?.image ? [req.body.image] : [];
      const hasImageInput = req.body?.images !== undefined || req.body?.image !== undefined;
      const MAX_IMAGES = 20, MAX_IMAGE_BYTES = 5 * 1024 * 1024, MAX_TOTAL_IMAGE_BYTES = 40 * 1024 * 1024;
      let images = [];
      let totalImageBytes = 0;
      let emailAttachmentImageBytes = 0;
      try {
        const processedImages = await processChatImages({
          rawImages,
          hasImageInput,
          emailAttachmentImages,
          otherAttachmentBytes:
            totalDocumentBytes + totalHtmlDocumentBytes + (ebook?.sizeBytes || 0) +
            (mhtml?.sizeBytes || 0) + (email?.sizeBytes || 0) + (outlookMsg?.sizeBytes || 0) +
            (pst?.sizeBytes || 0) + (mbox?.sizeBytes || 0) + totalSpreadsheetBytes +
            totalStructuredDataBytes + (presentation?.sizeBytes || 0) +
            totalDeveloperProjectBytes + totalDeveloperFileBytes + (audio?.sizeBytes || 0) +
            (video?.sizeBytes || 0),
          maxImages: MAX_IMAGES,
          maxImageBytes: MAX_IMAGE_BYTES,
          maxTotalImageBytes: MAX_TOTAL_IMAGE_BYTES,
          maxTotalAttachmentBytes: 40 * 1024 * 1024,
          recordValidationFailure: recordImageValidationFailure,
          recordEmailAttachmentEvent,
        });
        images = processedImages.images;
        totalImageBytes = processedImages.totalImageBytes;
        emailAttachmentImageBytes = processedImages.emailAttachmentImageBytes;
      } catch (error) {
        return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
          success: false,
          code: error?.code || "CHAT_IMAGE_INVALID",
          message: error?.message || "Upload valid JPEG, PNG, WEBP or GIF images.",
        });
      }
      documents.push(...emailAttachmentDocuments);
      totalExtractedChars += emailAttachmentTextCharacters;
      const combinedAttachmentBytes = totalImageBytes - emailAttachmentImageBytes + totalDocumentBytes + totalHtmlDocumentBytes + (ebook?.sizeBytes || 0) + (mhtml?.sizeBytes || 0) + (email?.sizeBytes || 0) + (outlookMsg?.sizeBytes || 0) + (pst?.sizeBytes || 0) + (mbox?.sizeBytes || 0) + totalSpreadsheetBytes + totalStructuredDataBytes + (presentation?.sizeBytes || 0) + totalDeveloperProjectBytes + totalDeveloperFileBytes + (audio?.sizeBytes || 0) + (video?.sizeBytes || 0);
      if (combinedAttachmentBytes > 40 * 1024 * 1024) {
        if (htmlDocuments.length) for (const item of htmlDocuments) await recordHtmlDocumentEvent("ai.chat.html_document.validation_failed", "FAILURE", { fileName: item.fileName, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE", totalAttachmentBytes: combinedAttachmentBytes });
        return res.status(413).json({ success: false, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE", message: "All attached files together must be 40 MB or smaller." });
      }
      if ((!message && images.length === 0 && documents.length === 0 && htmlDocuments.length === 0 && !ebook && !mhtml && !email && !outlookMsg && !pst && !mbox && spreadsheets.length === 0 && structuredData.length === 0 && !presentation && developerProjects.length === 0 && developerFiles.length === 0 && !audio && !video && !website) || message.length > MAX_CHAT_MESSAGE_CHARS) {
        console.warn("[Aether Chat API] Request validation failed", JSON.stringify({
          requestId,
          code: "CHAT_MESSAGE_INVALID",
          reason: !message && images.length === 0 && documents.length === 0 && htmlDocuments.length === 0 && !ebook && !mhtml && !email && !outlookMsg && !pst && !mbox && spreadsheets.length === 0 && structuredData.length === 0 && !presentation && developerProjects.length === 0 && developerFiles.length === 0 && !audio && !video && !website
            ? "MESSAGE_OR_ATTACHMENT_REQUIRED"
            : "MESSAGE_TOO_LONG",
          messageLength: message.length,
          maxMessageLength: MAX_CHAT_MESSAGE_CHARS,
        }));
        return res.status(400).json({ success: false, code: "CHAT_MESSAGE_INVALID", message: "Enter a message or attach an image, document, HTML web document, EPUB eBook, MHTML web archive, EML/Outlook MSG email or PST mailbox, spreadsheet, JSON/XML file, PPTX presentation, audio, video, website URL or developer project ZIP. Messages must not exceed 120,000 characters." });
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
      if (canReportProgress) {
        try {
          await progressService.update(progressId, {
            progress: 1,
            stage: "Validating request",
            status: "running",
            ownerUserId: req.auth?.userId,
          });
        } catch {
          // Progress reporting is best-effort and must not block chat processing.
        }
      }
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
      if (totalImageBytes - emailAttachmentImageBytes + totalDocumentBytes + totalHtmlDocumentBytes + (ebook?.sizeBytes || 0) + (mhtml?.sizeBytes || 0) + (email?.sizeBytes || 0) + (outlookMsg?.sizeBytes || 0) + (pst?.sizeBytes || 0) + (mbox?.sizeBytes || 0) + totalSpreadsheetBytes + totalStructuredDataBytes + (presentation?.sizeBytes || 0) + totalDeveloperProjectBytes + totalDeveloperFileBytes + (audio?.sizeBytes || 0) + (video?.sizeBytes || 0) > 40 * 1024 * 1024) {
        if (audio) await recordAudioEvent("ai.chat.audio.validation_failed", "FAILURE", { fileName: audio.fileName, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE" });
        if (video) await recordVideoEvent("ai.chat.video.validation_failed", "FAILURE", { fileName: video.fileName, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE" });
        return res.status(413).json({ success: false, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE", message: "All attached files together must be 40 MB or smaller." });
      }
      if (presentation) {
        try {
          const processedPresentation = await extractChatPresentation({
            presentation,
            images,
            totalImageBytes,
            totalExtractedChars,
            totalOtherAttachmentBytes:
              totalDocumentBytes + totalHtmlDocumentBytes + (ebook?.sizeBytes || 0) +
              (mhtml?.sizeBytes || 0) + (email?.sizeBytes || 0) + (outlookMsg?.sizeBytes || 0) +
              (pst?.sizeBytes || 0) + (mbox?.sizeBytes || 0) + totalSpreadsheetBytes +
              totalStructuredDataBytes + totalDeveloperProjectBytes + totalDeveloperFileBytes +
              (audio?.sizeBytes || 0) + (video?.sizeBytes || 0),
            maxImages: MAX_IMAGES,
            maxImageBytes: MAX_IMAGE_BYTES,
            maxTotalImageBytes: MAX_TOTAL_IMAGE_BYTES,
            maxTotalAttachmentBytes: 40 * 1024 * 1024,
            recordEvent: recordPresentationEvent,
          });
          presentation = processedPresentation.presentation;
          images.splice(0, images.length, ...processedPresentation.images);
          totalImageBytes = processedPresentation.totalImageBytes;
          totalExtractedChars = processedPresentation.totalExtractedChars;
        } catch (error) {
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({
            success: false,
            code: error?.code || "CHAT_PRESENTATION_EXTRACTION_FAILED",
            message: error?.message || "Unable to read this presentation.",
          });
        }
      }
      let aiResponseGenerated = false;
      try {
        if (website) {
          websiteAnalysisDocument = await analyzeChatWebsite({
            website,
            question: message,
            responseLanguage,
            mainAIService,
            recordEvent: recordWebsiteEvent,
            startedAt: requestStartedAt,
          });
        }
        if (video) {
          const processedVideoAnalysis = await analyzeChatVideo({
            video,
            mainAIService,
            responseLanguage,
            recordEvent: recordVideoEvent,
            startedAt: requestStartedAt,
          });
          videoAnalysisDocument = processedVideoAnalysis.document;
        }
        if (audio) {
          const processedAudioTranscription = await transcribeChatAudio({
            audio,
            mainAIService,
            responseLanguage,
            recordEvent: recordAudioEvent,
            startedAt: requestStartedAt,
          });
          audioTranscription = processedAudioTranscription.transcript;
          audioTranscriptDocument = processedAudioTranscription.document;
        }
        await audit("ai.chat.prompt.submitted", "SUCCESS", {
          prompt: audio ? "[Audio attached; transcription omitted from activity log]" : message || (images.length ? "[Images attached]" : documents.length ? "[Documents attached]" : htmlDocuments.length ? "[HTML documents attached]" : ebook ? "[EPUB eBook attached]" : mhtml ? "[MHTML web archive attached]" : email || outlookMsg || mbox ? "[Email mailbox attached; message bodies omitted from activity log]" : spreadsheets.length ? "[Spreadsheets attached]" : structuredData.length ? "[Structured data attached]" : presentation ? "[Presentation attached]" : developerProjects.length ? "[Developer project attached]" : developerFiles.length ? "[Developer source files attached]" : ""),
          responseLanguage,
          conversationId: req.body?.conversationId ?? null,
          inputInventory,
        });
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.received", "SUCCESS", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes, source: imageItem.source || "user", emailSourceType: imageItem.emailSourceType || null });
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
        for (const document of documents.filter((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType))) await audit("ai.chat.document.analysis_started", "STARTED", { inputType: "document", fileName: document.fileName, extractedCharacters: document.text.length });
        for (const item of emailAttachmentRecords) await recordEmailAttachmentEvent(item.sourceType, "analysis_started", "STARTED", { fileName: item.fileName, extractedType: item.kind, extractedCharacters: item.extractedCharacters || null });
        if (pst) await recordPstEvent("ai.chat.pst.analysis_started", "STARTED", { fileName: pst.fileName, messageCount: pst.metrics.messageCount, extractedCharacters: pst.metrics.extractedTextCharacters });
        if (mbox) await recordMboxEvent("ai.chat.mbox.analysis_started", "STARTED", { fileName: mbox.fileName, messageCount: mbox.metrics.messages, extractedCharacters: mbox.metrics.extractedCharacters });
        for (const spreadsheet of spreadsheets) await audit("ai.chat.spreadsheet.analysis_started", "STARTED", { inputType: "spreadsheet", fileName: spreadsheet.fileName, rowCount: spreadsheet.rowCount, sheetCount: spreadsheet.sheetCount, extractedCharacters: spreadsheet.text.length });
        for (const item of structuredData) await recordStructuredDataEvent("ai.chat.structured_data.analysis_started", "STARTED", { fileName: item.fileName, format: item.format, extractedCharacters: item.text.length, ...item.metrics });
        if (presentation) { await recordPresentationEvent("ai.chat.presentation.analysis_started", "STARTED", { fileName: presentation.fileName, slideCount: presentation.metrics.slideCount, extractedCharacters: presentation.text.length, extractedImageCount: presentation.metrics.extractedImageCount, skippedImageCount: presentation.metrics.skippedImageCount }); for (const [imageIndex, imageItem] of images.filter((item) => item.source === "presentation").entries()) await recordPresentationEvent("ai.chat.presentation.image_analysis_started", "STARTED", { fileName: presentation.fileName, imageIndex: imageIndex + 1, slideNumber: imageItem.slideNumber, altText: imageItem.altText || null, imageFileName: imageItem.fileName, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes }); }
        for (const project of developerProjects) await audit("ai.chat.developer_project.analysis_started", "STARTED", { inputType: "developer_project_archive", fileName: project.fileName, includedFiles: project.includedFiles, skippedEntries: project.skippedEntries, extractedCharacters: project.text.length });
        for (const file of developerFiles) await audit("ai.chat.developer_file.analysis_started", "STARTED", { inputType: "developer_file", fileName: file.fileName, extractedCharacters: file.text.length });
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.analysis_started", "STARTED", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes });
        }
        if (audio) await recordAudioEvent("ai.chat.audio.analysis_started", "STARTED", { fileName: audio.fileName, transcriptCharacters: audioTranscription?.length || 0 });
        if (video) await recordVideoEvent("ai.chat.video.claude_analysis_started", "STARTED", { fileName: video.fileName, extractedCharacters: videoAnalysisDocument?.text.length || 0 });
        if (website) await recordWebsiteEvent("ai.chat.website.claude_analysis_started", "STARTED", { host: website.host, extractedCharacters: websiteAnalysisDocument?.text.length || 0 });
        for (const item of htmlDocuments) await recordHtmlDocumentEvent("ai.chat.html_document.analysis_started", "STARTED", { fileName: item.fileName, extractedCharacters: item.text.length });
        if (ebook) await recordEbookEvent("ai.chat.ebook.analysis_started", "STARTED", { fileName: ebook.fileName, chapterCount: ebook.metrics.chapterCount, extractedCharacters: ebook.text.length });
        if (mhtml) await recordMhtmlEvent("ai.chat.mhtml.analysis_started", "STARTED", { fileName: mhtml.fileName, htmlPartCount: mhtml.metrics.htmlPartCount, extractedCharacters: mhtml.text.length });
        if (email) await recordEmailEvent("ai.chat.email.analysis_started", "STARTED", { fileName: email.fileName, attachmentCount: email.metrics.attachmentCount, extractedCharacters: email.text.length });
        if (outlookMsg) await recordOutlookMsgEvent("ai.chat.outlook_msg.analysis_started", "STARTED", { fileName: outlookMsg.fileName, attachmentCount: outlookMsg.metrics.attachmentCount, extractedCharacters: outlookMsg.text.length });
        const persistedUserMessageContent = `${message}${images.length ? `${message || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length ? "\n" : ""}[Images attached: ${images.map((item) => item.fileName).join(", ")}]` : ""}${documents.some((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType)) ? `${message || images.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length ? "\n" : ""}[Documents attached: ${documents.filter((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType)).map((item) => item.fileName).join(", ")}]` : ""}${htmlDocuments.length ? `${message || images.length || documents.length || ebook || mhtml || email || spreadsheets.length ? "\n" : ""}[HTML documents attached: ${htmlDocuments.map((item) => item.fileName).join(", ")}]` : ""}${ebook ? `${message || images.length || documents.length || htmlDocuments.length ? "\n" : ""}[eBook attached: ${ebook.fileName}]` : ""}${mhtml ? `${message || images.length || documents.length || htmlDocuments.length || ebook ? "\n" : ""}[MHTML web archive attached: ${mhtml.fileName}]` : ""}${email ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email ? "\n" : ""}[Email attached: ${email.fileName}]` : ""}${outlookMsg ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg ? "\n" : ""}[Outlook MSG attached: ${outlookMsg.fileName}]` : ""}${pst ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg ? "\n" : ""}[Outlook PST mailbox attached: ${pst.fileName} · ${pst.metrics.messageCount} emails extracted]` : ""}${mbox ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || pst ? "\n" : ""}[MBOX mailbox attached: ${mbox.fileName} · ${mbox.metrics.messages} emails extracted]` : ""}${spreadsheets.length ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email ? "\n" : ""}[Spreadsheets attached: ${spreadsheets.map((item) => item.fileName).join(", ")}]` : ""}${structuredData.length ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length ? "\n" : ""}[Structured data attached: ${structuredData.map((item) => item.fileName).join(", ")}]` : ""}${presentation ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length || structuredData.length ? "\n" : ""}[Presentation attached: ${presentation.fileName}]` : ""}${developerProjects.length ? `${message || images.length || documents.length || spreadsheets.length ? "\n" : ""}[Developer project attached: ${developerProjects.map((item) => item.fileName).join(", ")}]` : ""}${developerFiles.length ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length || developerProjects.length ? "\n" : ""}[Developer source files attached: ${developerFiles.map((item) => item.fileName).join(", ")}]` : ""}${audio ? `${message || images.length || documents.length || spreadsheets.length || developerProjects.length || developerFiles.length ? "\n" : ""}[Audio attached: ${audio.fileName}]` : ""}${video ? `${message || images.length || documents.length || spreadsheets.length || developerProjects.length || developerFiles.length || audio ? "\n" : ""}[Video attached: ${video.fileName}]` : ""}${website ? `${message || images.length || documents.length || spreadsheets.length || developerProjects.length || developerFiles.length || audio || video ? "\n" : ""}[Website analyzed: ${website.displayUrl}]` : ""}${emailAttachmentRecords.length ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length ? "\n" : ""}[Email attachments analyzed: ${emailAttachmentRecords.map((item) => item.fileName).join(", ")}]` : ""}`;
        const data = (images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || mbox || spreadsheets.length || structuredData.length || presentation || developerProjects.length || developerFiles.length || audio || video || website)
          ? await mainAIService.generate({
            message,
            images,
            documents: [...documents, ...htmlDocuments, ...(ebook ? [ebook] : []), ...(mhtml ? [mhtml] : []), ...(email ? [email] : []), ...(outlookMsg ? [outlookMsg] : []), ...spreadsheets, ...structuredData, ...(presentation ? [{ fileName: presentation.fileName, mimeType: "text/plain", text: presentation.text || "No readable slide text was extracted. Analyze the embedded presentation images as visual slide content.", inputType: "presentation" }] : []), ...developerProjects, ...developerFiles, ...(audioTranscriptDocument ? [audioTranscriptDocument] : []), ...(videoAnalysisDocument ? [videoAnalysisDocument] : []), ...(websiteAnalysisDocument ? [websiteAnalysisDocument] : [])],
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
        if (Array.isArray(data?.generatedFiles) && data.generatedFiles.length) {
          const persistedGeneratedFiles = await persistGeneratedChatFiles({
            responseData: data,
            providerManager,
            userId: actorUserId,
          });
          data.generatedFiles = persistedGeneratedFiles;
          await audit("ai.chat.generated_files.stored", "SUCCESS", {
            fileCount: persistedGeneratedFiles.length,
            totalBytes: persistedGeneratedFiles.reduce((sum, item) => sum + item.size, 0),
            provider: providerManager?.getDefaultProviderId?.() || null,
          });
        }
        for (const item of emailAttachmentRecords) await recordEmailAttachmentEvent(item.sourceType, "analysis_completed", "SUCCESS", { fileName: item.fileName, extractedType: item.kind, extractedCharacters: item.extractedCharacters || null, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (pst) await recordPstEvent("ai.chat.pst.analysis_completed", "SUCCESS", { fileName: pst.fileName, messageCount: pst.metrics.messageCount, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (mbox) await recordMboxEvent("ai.chat.mbox.analysis_completed", "SUCCESS", { fileName: mbox.fileName, messageCount: mbox.metrics.messages, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const document of documents.filter((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType))) await audit("ai.chat.document.analysis_completed", "SUCCESS", { inputType: "document", fileName: document.fileName, extractedCharacters: document.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const item of htmlDocuments) await recordHtmlDocumentEvent("ai.chat.html_document.analysis_completed", "SUCCESS", { fileName: item.fileName, extractedCharacters: item.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (ebook) await recordEbookEvent("ai.chat.ebook.analysis_completed", "SUCCESS", { fileName: ebook.fileName, chapterCount: ebook.metrics.chapterCount, extractedCharacters: ebook.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (mhtml) await recordMhtmlEvent("ai.chat.mhtml.analysis_completed", "SUCCESS", { fileName: mhtml.fileName, htmlPartCount: mhtml.metrics.htmlPartCount, extractedCharacters: mhtml.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (email) await recordEmailEvent("ai.chat.email.analysis_completed", "SUCCESS", { fileName: email.fileName, attachmentCount: email.metrics.attachmentCount, extractedCharacters: email.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (outlookMsg) await recordOutlookMsgEvent("ai.chat.outlook_msg.analysis_completed", "SUCCESS", { fileName: outlookMsg.fileName, attachmentCount: outlookMsg.metrics.attachmentCount, extractedCharacters: outlookMsg.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const spreadsheet of spreadsheets) await audit("ai.chat.spreadsheet.analysis_completed", "SUCCESS", { inputType: "spreadsheet", fileName: spreadsheet.fileName, rowCount: spreadsheet.rowCount, sheetCount: spreadsheet.sheetCount, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const item of structuredData) await recordStructuredDataEvent("ai.chat.structured_data.analysis_completed", "SUCCESS", { fileName: item.fileName, format: item.format, extractedCharacters: item.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (presentation) { await recordPresentationEvent("ai.chat.presentation.analysis_completed", "SUCCESS", { fileName: presentation.fileName, slideCount: presentation.metrics.slideCount, extractedImageCount: presentation.metrics.extractedImageCount, skippedImageCount: presentation.metrics.skippedImageCount, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt }); for (const [imageIndex, imageItem] of images.filter((item) => item.source === "presentation").entries()) await recordPresentationEvent("ai.chat.presentation.image_analysis_completed", "SUCCESS", { fileName: presentation.fileName, imageIndex: imageIndex + 1, slideNumber: imageItem.slideNumber, altText: imageItem.altText || null, imageFileName: imageItem.fileName, provider: data?.provider ?? null, model: data?.model ?? null }); }
        for (const project of developerProjects) await audit("ai.chat.developer_project.analysis_completed", "SUCCESS", { inputType: "developer_project_archive", fileName: project.fileName, includedFiles: project.includedFiles, skippedEntries: project.skippedEntries, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const file of developerFiles) await audit("ai.chat.developer_file.analysis_completed", "SUCCESS", { inputType: "developer_file", fileName: file.fileName, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.analysis_completed", "SUCCESS", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, source: imageItem.source || "user", emailSourceType: imageItem.emailSourceType || null, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        }
        if (audio) await recordAudioEvent("ai.chat.audio.analysis_completed", "SUCCESS", { fileName: audio.fileName, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (video) await recordVideoEvent("ai.chat.video.claude_analysis_completed", "SUCCESS", { fileName: video.fileName, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (website) await recordWebsiteEvent("ai.chat.website.claude_analysis_completed", "SUCCESS", { host: website.host, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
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
        if (persistedUserMessage?.id) {
          await chatDataService.completeTurn({
            userId: req.auth.userId,
            conversationId: req.body.conversationId,
            userMessageId: persistedUserMessage.id,
            assistant: data,
            assistantAttachments: Array.isArray(data?.generatedFiles) ? data.generatedFiles : [],
          });
          turnCompleted = true;
        }
        if (canReportProgress) await progressService.complete(progressId);
        return res.status(200).json({ success: true, message: "Main AI response generated successfully.", data, userMessageId: persistedUserMessage?.id ?? null });
      } catch (error) {
        // Diagnostic logging intentionally excludes request bodies, prompts, credentials,
        // encrypted payloads and attachment contents.
        const safeErrorMessage = String(error?.message || "Chat AI request failed.")
          .replace(/(authorization\\s*[:=]\\s*)Bearer\\s+[^\\s,;]+/gi, "$1[REDACTED]")
          .replace(/(api[_ -]?key|authorization|bearer|access[_ -]?token|refresh[_ -]?token)(\\s*[:=]\\s*)([^\\s,;]+)/gi, "$1$2[REDACTED]")
          .replace(/Bearer\\s+[^\\s,;]+/gi, "Bearer [REDACTED]")
          .slice(0, 500);
        console.error("[Aether Chat API] Request failed", JSON.stringify({
          requestId,
          route: "POST /api/ai/chat",
          statusCode: Number(error?.statusCode) || null,
          errorName: String(error?.name || "Error").slice(0, 100),
          errorCode: String(error?.code || "AI_REQUEST_FAILED").slice(0, 120),
          errorMessage: safeErrorMessage,
          durationMs: Date.now() - requestStartedAt,
          hasMessage: Boolean(message),
          messageLength: message.length,
          hasAttachments: Boolean(
            images.length || documents.length || htmlDocuments.length || ebook || mhtml ||
            email || outlookMsg || mbox || spreadsheets.length || structuredData.length ||
            presentation || developerProjects.length || developerFiles.length || audio ||
            video || website
          ),
        }));
        if (!turnCompleted && persistedUserMessage?.id && chatDataService?.failTurn) {
          try {
            await chatDataService.failTurn({
              userId: req.auth.userId,
              conversationId: req.body?.conversationId,
              userMessageId: persistedUserMessage.id,
              error,
            });
          } catch (persistenceError) {
            console.error("Unable to persist failed Chat AI message status.", persistenceError);
          }
        }
        if (!aiResponseGenerated) for (const item of emailAttachmentRecords) await recordEmailAttachmentEvent(item.sourceType, "analysis_failed", "FAILURE", { fileName: item.fileName, extractedType: item.kind, code: error?.code || "EMAIL_ATTACHMENT_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (pst && !aiResponseGenerated) await recordPstEvent("ai.chat.pst.analysis_failed", "FAILURE", { fileName: pst.fileName, messageCount: pst.metrics.messageCount, code: error?.code || "CHAT_PST_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (mbox && !aiResponseGenerated) await recordMboxEvent("ai.chat.mbox.analysis_failed", "FAILURE", { fileName: mbox.fileName, messageCount: mbox.metrics.messages, code: error?.code || "CHAT_MBOX_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (documents.some((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType)) && !aiResponseGenerated) for (const document of documents.filter((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType))) await audit("ai.chat.document.analysis_failed", "FAILURE", { inputType: "document", fileName: document.fileName, code: error?.code || "AI_DOCUMENT_ANALYSIS_FAILED" });
        if (htmlDocuments.length && !aiResponseGenerated) for (const item of htmlDocuments) await recordHtmlDocumentEvent("ai.chat.html_document.analysis_failed", "FAILURE", { fileName: item.fileName, code: error?.code || "AI_HTML_DOCUMENT_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (ebook && !aiResponseGenerated) await recordEbookEvent("ai.chat.ebook.analysis_failed", "FAILURE", { fileName: ebook.fileName, code: error?.code || "AI_EBOOK_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (mhtml && !aiResponseGenerated) await recordMhtmlEvent("ai.chat.mhtml.analysis_failed", "FAILURE", { fileName: mhtml.fileName, code: error?.code || "AI_MHTML_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (email && !aiResponseGenerated) await recordEmailEvent("ai.chat.email.analysis_failed", "FAILURE", { fileName: email.fileName, code: error?.code || "AI_EMAIL_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (outlookMsg && !aiResponseGenerated) await recordOutlookMsgEvent("ai.chat.outlook_msg.analysis_failed", "FAILURE", { fileName: outlookMsg.fileName, code: error?.code || "AI_OUTLOOK_MSG_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (spreadsheets.length && !aiResponseGenerated) for (const spreadsheet of spreadsheets) await audit("ai.chat.spreadsheet.analysis_failed", "FAILURE", { inputType: "spreadsheet", fileName: spreadsheet.fileName, code: error?.code || "AI_SPREADSHEET_ANALYSIS_FAILED" });
        if (structuredData.length && !aiResponseGenerated) for (const item of structuredData) await recordStructuredDataEvent("ai.chat.structured_data.analysis_failed", "FAILURE", { fileName: item.fileName, format: item.format, code: error?.code || "AI_STRUCTURED_DATA_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (presentation && !aiResponseGenerated) { await recordPresentationEvent("ai.chat.presentation.analysis_failed", "FAILURE", { fileName: presentation.fileName, code: error?.code || "AI_PRESENTATION_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt }); for (const [imageIndex, imageItem] of images.filter((item) => item.source === "presentation").entries()) await recordPresentationEvent("ai.chat.presentation.image_analysis_failed", "FAILURE", { fileName: presentation.fileName, imageIndex: imageIndex + 1, slideNumber: imageItem.slideNumber, altText: imageItem.altText || null, imageFileName: imageItem.fileName, code: error?.code || "AI_PRESENTATION_IMAGE_ANALYSIS_FAILED" }); }
        if (audio && audioTranscription) await recordAudioEvent("ai.chat.audio.analysis_failed", "FAILURE", { fileName: audio.fileName, code: error?.code || "AI_AUDIO_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (video && videoAnalysisDocument) await recordVideoEvent("ai.chat.video.claude_analysis_failed", "FAILURE", { fileName: video.fileName, code: error?.code || "AI_VIDEO_CLAUDE_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (website && websiteAnalysisDocument) await recordWebsiteEvent("ai.chat.website.claude_analysis_failed", "FAILURE", { host: website.host, code: error?.code || "AI_WEBSITE_CLAUDE_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (developerProjects.length && !aiResponseGenerated) for (const project of developerProjects) await audit("ai.chat.developer_project.analysis_failed", "FAILURE", { inputType: "developer_project_archive", fileName: project.fileName, code: error?.code || "AI_DEVELOPER_PROJECT_ANALYSIS_FAILED" });
        if (developerFiles.length && !aiResponseGenerated) for (const file of developerFiles) await audit("ai.chat.developer_file.analysis_failed", "FAILURE", { inputType: "developer_file", fileName: file.fileName, code: error?.code || "AI_DEVELOPER_FILE_ANALYSIS_FAILED" });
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
