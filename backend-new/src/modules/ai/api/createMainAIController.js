import { AI_UTILITY_SCOPES } from "../../ai-utilities/domain/utilityCatalog.js";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import ExcelJS from "exceljs";
import csvParser from "csv-parser";
import { Readable } from "node:stream";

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
      const recordDocumentEvent = async (action, outcome, details = {}) => {
        try {
          await activityService?.record?.({
            actorUserId, actorType: ["ai.chat.document.received", "ai.chat.document.validated"].includes(action) ? "USER" : "AI",
            module: "AI", action, entityType: "chat_request", outcome, requestId, details,
          });
        } catch { /* document audit must never interrupt Chat AI */ }
      };
      const rawDocuments = Array.isArray(req.body?.documents) ? req.body.documents : [];
      const documents = [];
      const MAX_DOCUMENTS = 5, MAX_DOCUMENT_BYTES = 10 * 1024 * 1024, MAX_TOTAL_DOCUMENT_BYTES = 20 * 1024 * 1024, MAX_EXTRACTED_CHARS = 100_000;
      if (req.body?.documents !== undefined && (!Array.isArray(rawDocuments) || rawDocuments.length < 1 || rawDocuments.length > MAX_DOCUMENTS)) {
        await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { code: "CHAT_DOCUMENT_COUNT_INVALID" });
        return res.status(400).json({ success: false, code: "CHAT_DOCUMENT_COUNT_INVALID", message: "Attach between 1 and 5 documents." });
      }
      let totalDocumentBytes = 0, totalExtractedChars = 0;
      for (let index = 0; index < rawDocuments.length; index += 1) {
        const item = rawDocuments[index];
        const match = typeof item?.dataUrl === "string" ? item.dataUrl.match(/^data:(application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|text\/plain);base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(item?.fileName || `document-${index + 1}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        if (!match) {
          await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { fileName, code: "CHAT_DOCUMENT_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_DOCUMENT_TYPE_INVALID", message: "Upload PDF, DOCX or TXT documents only." });
        }
        const mimeType = match[1], encoded = match[2], bytes = Buffer.from(encoded, "base64");
        if (!bytes.length || bytes.toString("base64") !== encoded) {
          await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_DOCUMENT_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_DOCUMENT_INVALID", message: "Document data is malformed." });
        }
        if (bytes.length > MAX_DOCUMENT_BYTES || (totalDocumentBytes += bytes.length) > MAX_TOTAL_DOCUMENT_BYTES) {
          await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_DOCUMENT_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_DOCUMENT_TOO_LARGE", message: "Each document must be 10 MB or smaller and all documents together must be 20 MB or smaller." });
        }
        const isPdf = mimeType === "application/pdf" && bytes.subarray(0, 5).toString("ascii") === "%PDF-";
        const isDocx = mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" && bytes.subarray(0, 2).toString("ascii") === "PK";
        const isText = mimeType === "text/plain" && !bytes.includes(0);
        if (!(isPdf || isDocx || isText)) {
          await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_DOCUMENT_SIGNATURE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_DOCUMENT_SIGNATURE_INVALID", message: "The document content does not match its declared file type." });
        }
        await recordDocumentEvent("ai.chat.document.received", "SUCCESS", { inputType: "document", fileName, mimeType, sizeBytes: bytes.length });
        await recordDocumentEvent("ai.chat.document.validated", "SUCCESS", { inputType: "document", fileName, mimeType, sizeBytes: bytes.length });
        await recordDocumentEvent("ai.chat.document.text_extraction_started", "STARTED", { fileName, mimeType });
        let extractedText = "", pageCount = null;
        try {
          if (isPdf) {
            const parsed = await pdfParse(bytes, { max: 0 });
            extractedText = parsed.text || "";
            pageCount = parsed.numpages ?? null;
          } else if (isDocx) {
            const parsed = await mammoth.extractRawText({ buffer: bytes });
            extractedText = parsed.value || "";
          } else {
            extractedText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
          }
          extractedText = extractedText.replace(/\u0000/g, "").trim();
          if (!extractedText) throw Object.assign(new Error("No readable text was found in this document."), { code: "CHAT_DOCUMENT_EMPTY" });
          if (extractedText.length > MAX_EXTRACTED_CHARS || totalExtractedChars + extractedText.length > MAX_EXTRACTED_CHARS) {
            throw Object.assign(new Error("Extracted document text exceeds the 100,000 character limit."), { code: "CHAT_DOCUMENT_TEXT_TOO_LARGE", statusCode: 413 });
          }
          totalExtractedChars += extractedText.length;
          documents.push({ fileName, mimeType, text: extractedText, sizeBytes: bytes.length, pageCount });
          await recordDocumentEvent("ai.chat.document.text_extracted", "SUCCESS", { fileName, mimeType, extractedCharacters: extractedText.length, pageCount });
        } catch (error) {
          await recordDocumentEvent("ai.chat.document.text_extraction_failed", "FAILURE", { fileName, mimeType, code: error?.code || "CHAT_DOCUMENT_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_DOCUMENT_EXTRACTION_FAILED", message: error?.message || "Unable to extract text from this document." });
        }
      }
      const recordSpreadsheetEvent = async (action, outcome, details = {}) => {
        try {
          await activityService?.record?.({
            actorUserId, actorType: ["ai.chat.spreadsheet.received", "ai.chat.spreadsheet.validated"].includes(action) ? "USER" : "AI",
            module: "AI", action, entityType: "chat_request", outcome, requestId, details,
          });
        } catch { /* spreadsheet audit must never interrupt Chat AI */ }
      };
      const rawSpreadsheets = Array.isArray(req.body?.spreadsheets) ? req.body.spreadsheets : [];
      const spreadsheets = [];
      const MAX_SPREADSHEETS = 5, MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024, MAX_TOTAL_SPREADSHEET_BYTES = 20 * 1024 * 1024, MAX_SPREADSHEET_ROWS = 5000, MAX_SPREADSHEET_COLUMNS = 100;
      if (req.body?.spreadsheets !== undefined && (!Array.isArray(rawSpreadsheets) || rawSpreadsheets.length < 1 || rawSpreadsheets.length > MAX_SPREADSHEETS)) {
        await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { code: "CHAT_SPREADSHEET_COUNT_INVALID" });
        return res.status(400).json({ success: false, code: "CHAT_SPREADSHEET_COUNT_INVALID", message: "Attach between 1 and 5 spreadsheets." });
      }
      let totalSpreadsheetBytes = 0;
      for (let index = 0; index < rawSpreadsheets.length; index += 1) {
        const item = rawSpreadsheets[index];
        const match = typeof item?.dataUrl === "string" ? item.dataUrl.match(/^data:(text\/csv|application\/csv|application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet);base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(item?.fileName || `spreadsheet-${index + 1}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        if (!match) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { fileName, code: "CHAT_SPREADSHEET_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_SPREADSHEET_TYPE_INVALID", message: "Upload CSV or XLSX spreadsheets only." });
        }
        const mimeType = match[1], encoded = match[2], bytes = Buffer.from(encoded, "base64");
        if (!bytes.length || bytes.toString("base64") !== encoded) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_SPREADSHEET_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_SPREADSHEET_INVALID", message: "Spreadsheet data is malformed." });
        }
        if (bytes.length > MAX_SPREADSHEET_BYTES || (totalSpreadsheetBytes += bytes.length) > MAX_TOTAL_SPREADSHEET_BYTES) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_SPREADSHEET_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_SPREADSHEET_TOO_LARGE", message: "Each spreadsheet must be 10 MB or smaller and all spreadsheets together must be 20 MB or smaller." });
        }
        const isXlsx = mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" && bytes.subarray(0, 2).toString("ascii") === "PK";
        const isCsv = (mimeType === "text/csv" || mimeType === "application/csv") && !bytes.includes(0);
        if (!(isXlsx || isCsv)) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_SPREADSHEET_SIGNATURE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_SPREADSHEET_SIGNATURE_INVALID", message: "Spreadsheet content does not match its declared file type." });
        }
        await recordSpreadsheetEvent("ai.chat.spreadsheet.received", "SUCCESS", { inputType: "spreadsheet", fileName, mimeType, sizeBytes: bytes.length });
        await recordSpreadsheetEvent("ai.chat.spreadsheet.validated", "SUCCESS", { inputType: "spreadsheet", fileName, mimeType, sizeBytes: bytes.length });
        await recordSpreadsheetEvent("ai.chat.spreadsheet.extraction_started", "STARTED", { fileName, mimeType });
        try {
          let extractedText = "", rowCount = 0, sheetCount = 0, columnCount = 0;
          if (isXlsx) {
            const workbook = new ExcelJS.Workbook();
            await workbook.xlsx.load(bytes);
            sheetCount = workbook.worksheets.length;
            for (const worksheet of workbook.worksheets) {
              extractedText += `\n\n[Sheet: ${worksheet.name}]\n`;
              let sheetRows = 0;
              worksheet.eachRow({ includeEmpty: false }, (row) => {
                sheetRows += 1;
                if (sheetRows > MAX_SPREADSHEET_ROWS || rowCount >= MAX_SPREADSHEET_ROWS) throw Object.assign(new Error("Spreadsheet exceeds the 5,000 row limit."), { code: "CHAT_SPREADSHEET_ROWS_TOO_MANY", statusCode: 413 });
                const values = row.values.slice(1, MAX_SPREADSHEET_COLUMNS + 1).map((value) => {
                  if (value === null || value === undefined) return "";
                  if (typeof value === "object") {
                    if ("text" in value) return String(value.text ?? "");
                    if ("result" in value) return String(value.result ?? "");
                    if ("richText" in value) return value.richText.map((part) => part.text || "").join("");
                    return JSON.stringify(value);
                  }
                  return String(value);
                });
                columnCount = Math.max(columnCount, values.length);
                extractedText += values.join("\t") + "\n";
                rowCount += 1;
                if (extractedText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Extracted spreadsheet text exceeds the 100,000 character limit."), { code: "CHAT_SPREADSHEET_TEXT_TOO_LARGE", statusCode: 413 });
              });
            }
          } else {
            const csvText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
            const parser = Readable.from([csvText]).pipe(csvParser({ headers: false, maxRowBytes: 1024 * 1024 }));
            for await (const row of parser) {
              if (rowCount >= MAX_SPREADSHEET_ROWS) throw Object.assign(new Error("Spreadsheet exceeds the 5,000 row limit."), { code: "CHAT_SPREADSHEET_ROWS_TOO_MANY", statusCode: 413 });
              const values = Object.values(row).slice(0, MAX_SPREADSHEET_COLUMNS).map((value) => String(value ?? ""));
              columnCount = Math.max(columnCount, values.length);
              extractedText += values.join("\t") + "\n";
              rowCount += 1;
              if (extractedText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Extracted spreadsheet text exceeds the 100,000 character limit."), { code: "CHAT_SPREADSHEET_TEXT_TOO_LARGE", statusCode: 413 });
            }
            sheetCount = 1;
          }
          extractedText = extractedText.trim();
          if (!extractedText || rowCount === 0) throw Object.assign(new Error("No spreadsheet rows were found."), { code: "CHAT_SPREADSHEET_EMPTY" });
          if (totalExtractedChars + extractedText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Combined extracted file text exceeds the 100,000 character limit."), { code: "CHAT_SPREADSHEET_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += extractedText.length;
          spreadsheets.push({ fileName, mimeType, text: extractedText, sizeBytes: bytes.length, rowCount, sheetCount, columnCount, inputType: "spreadsheet" });
          await recordSpreadsheetEvent("ai.chat.spreadsheet.extracted", "SUCCESS", { fileName, mimeType, rowCount, sheetCount, columnCount, extractedCharacters: extractedText.length });
        } catch (error) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.extraction_failed", "FAILURE", { fileName, mimeType, code: error?.code || "CHAT_SPREADSHEET_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_SPREADSHEET_EXTRACTION_FAILED", message: error?.message || "Unable to read this spreadsheet." });
        }
      }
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
        if (totalImageBytes > MAX_TOTAL_IMAGE_BYTES || totalImageBytes + totalDocumentBytes + totalSpreadsheetBytes > 40 * 1024 * 1024) { await recordImageValidationFailure("CHAT_IMAGES_TOTAL_TOO_LARGE", match[1]); return res.status(413).json({ success: false, code: "CHAT_IMAGES_TOTAL_TOO_LARGE", message: "All attached images and documents together must be 40 MB or smaller." }); }
        const signatureMatches = match[1] === "image/jpeg" ? imageBytes[0] === 0xff && imageBytes[1] === 0xd8 && imageBytes[2] === 0xff
          : match[1] === "image/png" ? imageBytes.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))
          : match[1] === "image/gif" ? ["GIF87a","GIF89a"].includes(imageBytes.subarray(0,6).toString("ascii"))
          : imageBytes.subarray(0,4).toString("ascii")==="RIFF" && imageBytes.subarray(8,12).toString("ascii")==="WEBP";
        if (!signatureMatches) { await recordImageValidationFailure("CHAT_IMAGE_TYPE_MISMATCH", match[1]); return res.status(400).json({ success: false, code: "CHAT_IMAGE_TYPE_MISMATCH", message: "Image content does not match its declared file type." }); }
        images.push({ mimeType: match[1], data: match[2], fileName: String(imageInput.fileName || `image-${index+1}`).replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120), sizeBytes: imageBytes.length });
      }
      if ((!message && images.length === 0 && documents.length === 0 && spreadsheets.length === 0) || message.length > 4000) {
        return res.status(400).json({ success: false, code: "CHAT_MESSAGE_INVALID", message: "Enter a message or attach an image, document or spreadsheet. Messages must not exceed 4000 characters." });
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
          prompt: message || (images.length ? "[Images attached]" : documents.length ? "[Documents attached]" : spreadsheets.length ? "[Spreadsheets attached]" : ""),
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
        for (const document of documents) await audit("ai.chat.document.analysis_started", "STARTED", { inputType: "document", fileName: document.fileName, extractedCharacters: document.text.length });
        for (const spreadsheet of spreadsheets) await audit("ai.chat.spreadsheet.analysis_started", "STARTED", { inputType: "spreadsheet", fileName: spreadsheet.fileName, rowCount: spreadsheet.rowCount, sheetCount: spreadsheet.sheetCount, extractedCharacters: spreadsheet.text.length });
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.analysis_started", "STARTED", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes });
        }
        const data = (images.length || documents.length || spreadsheets.length)
          ? await mainAIService.generate({
            message,
            images,
            documents: [...documents, ...spreadsheets],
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
        for (const document of documents) await audit("ai.chat.document.analysis_completed", "SUCCESS", { inputType: "document", fileName: document.fileName, extractedCharacters: document.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const spreadsheet of spreadsheets) await audit("ai.chat.spreadsheet.analysis_completed", "SUCCESS", { inputType: "spreadsheet", fileName: spreadsheet.fileName, rowCount: spreadsheet.rowCount, sheetCount: spreadsheet.sheetCount, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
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
            userMessage: `${message}${images.length ? `${message || documents.length || spreadsheets.length ? "\n" : ""}[Images attached: ${images.map((item) => item.fileName).join(", ")}]` : ""}${documents.length ? `${message || images.length || spreadsheets.length ? "\n" : ""}[Documents attached: ${documents.map((item) => item.fileName).join(", ")}]` : ""}${spreadsheets.length ? `${message || images.length || documents.length ? "\n" : ""}[Spreadsheets attached: ${spreadsheets.map((item) => item.fileName).join(", ")}]` : ""}`,
            assistant: data,
          });
        }
        if (canReportProgress) await progressService.complete(progressId);
        return res.status(200).json({ success: true, message: "Main AI response generated successfully.", data });
      } catch (error) {
        if (documents.length && !aiResponseGenerated) for (const document of documents) await audit("ai.chat.document.analysis_failed", "FAILURE", { inputType: "document", fileName: document.fileName, code: error?.code || "AI_DOCUMENT_ANALYSIS_FAILED" });
        if (spreadsheets.length && !aiResponseGenerated) for (const spreadsheet of spreadsheets) await audit("ai.chat.spreadsheet.analysis_failed", "FAILURE", { inputType: "spreadsheet", fileName: spreadsheet.fileName, code: error?.code || "AI_SPREADSHEET_ANALYSIS_FAILED" });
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
