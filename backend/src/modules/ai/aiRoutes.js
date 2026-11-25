import express from "express";
import rateLimit from "express-rate-limit";
import db from "../../config/database.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { getCryptoSessionKey } from "../../services/cryptoSessionStore.js";
import { encryptJson, decryptJson } from "../../utils/crypto.js";
import {
  MAX_MESSAGE_LENGTH,
  validateConversationId,
  validateMessage,
  validateResponseLanguage,
} from "./validators/chatRequest.js";
import { isReplayRequest } from "./services/encryptedChatReplayGuard.js";
import { createAIProviderOrchestrator } from "./services/aiProviderOrchestrator.js";
import { recordAIRequestEvent } from "./services/aiRequestTelemetry.js";
import { buildKnowledgeContext, mergeKnowledgeMatches, retrievePublishedKnowledge } from "./services/knowledgeRetrievalService.js";
import { createGeminiEmbeddingProvider, retrieveSemanticPublishedKnowledge } from "./services/knowledgeEmbeddingService.js";
import { recordAuditEvent } from "../admin/services/auditLogService.js";

const router = express.Router();
const generateAIResponse = createAIProviderOrchestrator({ database: db });
const generateAIResponseWithTelemetry = async (
  message,
  profile,
  conversationMessages,
  responseLanguage,
  userId,
  knowledgeContext = "",
  responsePreferences = {},
) => {
  const startedAt = Date.now();
  let result;

  try {
    result = await generateAIResponse(
      message,
      profile,
      conversationMessages,
      responseLanguage,
      knowledgeContext,
      responsePreferences,
    );
  } catch (error) {
    try {
      recordAIRequestEvent(db, {
        userId,
        profileId: profile?.id ?? null,
        providerName: profile?.provider_name ?? null,
        modelName: profile?.model ?? null,
        outcome: "FAILURE",
        httpStatus: Number.isInteger(error.statusCode) ? error.statusCode : 500,
        latencyMs: Date.now() - startedAt,
        failureCode: "UNHANDLED_PROVIDER_ERROR",
      });
    } catch {
      // Telemetry must never interrupt the chat response path.
    }
    throw error;
  }

  try {
    const data = result?.body?.data ?? {};
    recordAIRequestEvent(db, {
      userId,
      profileId: profile?.id ?? null,
      providerName: data.provider ?? profile?.provider_name ?? null,
      modelName: data.model ?? profile?.model ?? null,
      outcome: result?.body?.success === true ? "SUCCESS" : "FAILURE",
      httpStatus: result?.status ?? 500,
      latencyMs: Date.now() - startedAt,
      failureCode: result?.body?.success === true
        ? null
        : `HTTP_${result?.status ?? 500}`,
    });
  } catch {
    // Telemetry must never interrupt the chat response path.
  }

  return result;
};


function optionalAuthenticateToken(req, res, next) {
  const authHeader = req.get("Authorization");

  if (!authHeader) {
    return next();
  }

  return authMiddleware(req, res, next);
}

function getUserResponsePreferences(userId) {
  if (!userId) return {};
  const row = db.prepare("SELECT settings_json FROM user_settings WHERE user_id = ?").get(userId);
  if (!row) return {};
  try {
    const value = JSON.parse(row.settings_json);
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}


const MAX_CONTEXT_MESSAGES = 15;
const MAX_CONTEXT_MESSAGE_CHARS = 4000;
const MAX_CONTEXT_TOTAL_CHARS = 20000;

let knowledgeEmbeddingProvider = null;
try {
  knowledgeEmbeddingProvider = createGeminiEmbeddingProvider();
} catch (error) {
  console.error("Knowledge embedding provider configuration is invalid:", {
    name: error?.name || "Error",
  });
}

async function getPublishedKnowledgeContext(message) {
  try {
    const keywordMatches = retrievePublishedKnowledge(db, message, 5);
    let semanticMatches = [];
    if (knowledgeEmbeddingProvider) {
      try {
        semanticMatches = await retrieveSemanticPublishedKnowledge(
          db,
          message,
          knowledgeEmbeddingProvider,
          5,
        );
      } catch (error) {
        console.warn("Semantic knowledge retrieval unavailable; using keyword retrieval:", {
          name: error?.name || "Error",
        });
      }
    }
    const matches = mergeKnowledgeMatches(keywordMatches, semanticMatches, 5);
    return buildKnowledgeContext(matches);
  } catch (error) {
    console.error("Published knowledge retrieval failed:", {
      name: error?.name || "Error",
    });
    return { instruction: "", sources: [] };
  }
}

const userDataActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many personal data export or deletion requests. Please try again later.",
  },
});

const publicChatLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many chat requests. Please try again later.",
  },
});

function getAuthorizedAIProfile(profileId, userId) {
  if (!userId) {
    return {
      success: false,
      status: 401,
      message: "Login is required to use an AI Profile.",
    };
  }

  const id = Number(profileId);

  if (!Number.isSafeInteger(id) || id < 1) {
    return {
      success: false,
      status: 400,
      message: "Invalid AI Profile ID.",
    };
  }

  const profile = db
    .prepare(
      `
    SELECT
      ap.id,
      ap.workspace_id,
      ap.name,
      ap.model,
      ap.system_instructions,
      ap.is_enabled,
      p.id AS provider_id,
      p.name AS provider_name,
      p.provider_type,
      p.base_url,
      p.encrypted_api_key,
      p.encryption_iv,
      p.encryption_auth_tag,
      p.default_model,
      p.is_enabled AS provider_enabled
    FROM ai_profiles ap
    JOIN ai_providers p ON p.id = ap.provider_id
    WHERE ap.id = ?
      AND ap.is_enabled = 1
      AND p.is_enabled = 1
      AND (
        EXISTS (
          SELECT 1
          FROM workspace_members wm
          WHERE wm.workspace_id = ap.workspace_id
            AND wm.user_id = ?
        )
        OR EXISTS (
          SELECT 1
          FROM workspaces w
          WHERE w.id = ap.workspace_id
            AND w.owner_user_id = ?
        )
      )
  `,
    )
    .get(id, userId, userId);

  if (!profile) {
    return {
      success: false,
      status: 404,
      message: "AI Profile not found or unavailable.",
    };
  }

  return {
    success: true,
    profile,
  };
}

function saveUserMessage(conversationId, message) {
  db.prepare(
    `
    INSERT INTO messages (conversation_id, role, content)
    VALUES (?, 'user', ?)
    `,
  ).run(conversationId, message);

  db.prepare(
    `
    UPDATE conversations
    SET
      title = CASE
        WHEN title = 'New Chat' THEN ?
        ELSE title
      END,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
  ).run(message.slice(0, 60), conversationId);
}

function saveAssistantMessage(conversationId, data) {
  db.prepare(
    `
    INSERT INTO messages (
      conversation_id,
      role,
      content,
      provider,
      model
    )
    VALUES (?, 'assistant', ?, ?, ?)
    `,
  ).run(conversationId, data.reply, data.provider ?? null, data.model ?? null);

  db.prepare(
    `
    UPDATE conversations
    SET updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
  ).run(conversationId);
}

function getOwnedConversation(conversationId, userId) {
  return db
    .prepare(
      `
      SELECT id, profile_id
      FROM conversations
      WHERE id = ? AND user_id = ?
      `,
    )
    .get(conversationId, userId);
}

function getConversationContext(conversationId, userId) {
  if (!conversationId || !userId) {
    return [];
  }

  const rows = db
    .prepare(
      `
        SELECT m.role, m.content
        FROM messages m
        INNER JOIN conversations c
          ON c.id = m.conversation_id
        WHERE m.conversation_id = ?
          AND c.user_id = ?
          AND m.role IN ('user', 'assistant')
        ORDER BY m.id DESC
        LIMIT ?
      `,
    )
    .all(conversationId, userId, MAX_CONTEXT_MESSAGES);

  const selectedMessages = [];
  let totalChars = 0;

  // Start with the newest messages.
  for (const row of rows) {
    if (
      !["user", "assistant"].includes(row.role) ||
      typeof row.content !== "string"
    ) {
      continue;
    }

    const content = row.content.trim().slice(-MAX_CONTEXT_MESSAGE_CHARS);

    if (!content) {
      continue;
    }

    if (totalChars + content.length > MAX_CONTEXT_TOTAL_CHARS) {
      continue;
    }

    selectedMessages.push({
      role: row.role,
      content,
    });

    totalChars += content.length;
  }

  // Return messages in chronological order.
  return selectedMessages.reverse();
}

function validateConversationProfile(conversation, requestedProfileId) {
  const storedProfileId = conversation.profile_id ?? null;

  const requestedId =
    requestedProfileId === undefined ||
    requestedProfileId === null ||
    requestedProfileId === ""
      ? null
      : Number(requestedProfileId);

  if (storedProfileId !== requestedId) {
    return {
      valid: false,
      status: 409,
      message:
        "This conversation is linked to a different AI Profile. Start a new conversation to change profiles.",
    };
  }

  return { valid: true };
}

/* POST /api/ai/conversations */

/* POST /api/ai/conversations */
router.post("/conversations", authMiddleware, (req, res, next) => {
  try {
    const rawProfileId = req.body?.profileId;
    let profileId = null;

    if (
      rawProfileId !== undefined &&
      rawProfileId !== null &&
      rawProfileId !== ""
    ) {
      const profileResult = getAuthorizedAIProfile(rawProfileId, req.user.id);

      if (!profileResult.success) {
        return res.status(profileResult.status).json({
          success: false,
          message: profileResult.message,
        });
      }

      profileId = profileResult.profile.id;
    }

    const result = db
      .prepare(
        `
        INSERT INTO conversations (user_id, title, profile_id)
        VALUES (?, ?, ?)
        `,
      )
      .run(req.user.id, "New Chat", profileId);

    const conversation = db
      .prepare(
        `
        SELECT id, title, profile_id, created_at, updated_at
        FROM conversations
        WHERE id = ? AND user_id = ?
        `,
      )
      .get(result.lastInsertRowid, req.user.id);

    return res.status(201).json({
      success: true,
      message: "Conversation created successfully.",
      data: conversation,
    });
  } catch (error) {
    next(error);
  }
});

/* GET /api/ai/conversations */

/* GET /api/ai/conversations */
router.get("/conversations", authMiddleware, (req, res, next) => {
  try {
    const conversations = db
      .prepare(
        `
        SELECT
          c.id,
          c.title,
          c.profile_id,
          c.created_at,
          c.updated_at,
          (
            SELECT m.content
            FROM messages m
            WHERE m.conversation_id = c.id
            ORDER BY m.id DESC
            LIMIT 1
          ) AS last_message
        FROM conversations c
        WHERE c.user_id = ?
        ORDER BY c.updated_at DESC, c.id DESC
        LIMIT 100
        `,
      )
      .all(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Conversation history retrieved successfully.",
      data: conversations,
    });
  } catch (error) {
    next(error);
  }
});

/* GET /api/ai/conversations/export - export only the authenticated user's own data. */
router.get("/conversations/export", userDataActionLimiter, authMiddleware, (req, res, next) => {
  try {
    const conversations = db.prepare(`
      SELECT id, title, profile_id, created_at, updated_at
      FROM conversations
      WHERE user_id = ?
      ORDER BY created_at ASC, id ASC
    `).all(req.user.id);
    const byId = new Map(conversations.map((item) => [item.id, { ...item, messages: [] }]));
    const messages = db.prepare(`
      SELECT m.conversation_id, m.role, m.content, m.provider, m.model, m.created_at
      FROM messages m
      INNER JOIN conversations c ON c.id = m.conversation_id
      WHERE c.user_id = ? AND m.role IN ('user', 'assistant')
      ORDER BY m.conversation_id ASC, m.id ASC
    `).all(req.user.id);
    for (const message of messages) {
      byId.get(message.conversation_id)?.messages.push({
        role: message.role,
        content: message.content,
        provider: message.provider,
        model: message.model,
        createdAt: message.created_at,
      });
    }
    recordAuditEvent({
      actorUserId: req.user.id,
      action: "USER_CHAT_DATA_EXPORTED",
      entityType: "USER_DATA",
      entityId: String(req.user.id),
      metadata: { conversationCount: conversations.length, messageCount: messages.length },
    });
    return res.status(200).json({
      success: true,
      message: "Your chat data export is ready.",
      data: {
        exportedAt: new Date().toISOString(),
        conversationCount: conversations.length,
        messageCount: messages.length,
        conversations: [...byId.values()],
      },
    });
  } catch (error) {
    return next(error);
  }
});


/* GET /api/ai/conversations/:id/messages */
router.get("/conversations/:id/messages", authMiddleware, (req, res, next) => {
  try {
    const conversationId = Number(req.params.id);

    if (!Number.isSafeInteger(conversationId) || conversationId < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const conversation = db
      .prepare(
        `
          SELECT id, title, created_at, updated_at
          FROM conversations
          WHERE id = ? AND user_id = ?
          `,
      )
      .get(conversationId, req.user.id);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const messages = db
      .prepare(
        `
          SELECT id, role, content, provider, model, created_at
          FROM messages
          WHERE conversation_id = ?
          ORDER BY id ASC
          `,
      )
      .all(conversationId);

    return res.status(200).json({
      success: true,
      message: "Messages retrieved successfully.",
      data: { conversation, messages },
    });
  } catch (error) {
    next(error);
  }
});


/* DELETE /api/ai/conversations - delete all chat history owned by the authenticated user. */
router.delete("/conversations", userDataActionLimiter, authMiddleware, (req, res, next) => {
  try {
    if (req.body?.confirm !== "DELETE_MY_CHAT_HISTORY") {
      return res.status(400).json({
        success: false,
        message: "Explicit confirmation is required to delete your chat history.",
      });
    }
    const deletedCount = db.transaction(() => {
      const count = db.prepare("SELECT COUNT(*) AS total FROM conversations WHERE user_id = ?").get(req.user.id).total;
      db.prepare("DELETE FROM conversations WHERE user_id = ?").run(req.user.id);
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "USER_CHAT_HISTORY_DELETED",
        entityType: "USER_DATA",
        entityId: String(req.user.id),
        metadata: { deletedConversationCount: count },
      });
      return count;
    }).immediate();
    return res.status(200).json({
      success: true,
      message: "Your chat history was deleted.",
      data: { deletedConversationCount: deletedCount },
    });
  } catch (error) {
    return next(error);
  }
});

/* DELETE /api/ai/conversations/:id */
router.delete("/conversations/:id", authMiddleware, (req, res, next) => {
  try {
    const conversationId = Number(req.params.id);

    if (!Number.isSafeInteger(conversationId) || conversationId < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const result = db
      .prepare(
        `
          DELETE FROM conversations
          WHERE id = ? AND user_id = ?
          `,
      )
      .run(conversationId, req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Conversation deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
});

/* POST /api/ai/chat - normal JSON chat */
router.post(
  "/chat",
  publicChatLimiter,
  optionalAuthenticateToken,
  async (req, res, next) => {
    try {
      const message =
        typeof req.body?.message === "string" ? req.body.message.trim() : "";

      if (!validateMessage(message)) {
        return res.status(400).json({
          success: false,
          message: `Message is required and must not exceed ${MAX_MESSAGE_LENGTH} characters.`,
        });
      }

      const languageValidation = validateResponseLanguage(
        req.body?.responseLanguage,
      );

      if (!languageValidation.valid) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid response language. Supported values: auto, en, mr, hi.",
        });
      }

      const responsePreferences = getUserResponsePreferences(req.user?.id);
      const responseLanguage = languageValidation.language === "auto"
        ? (responsePreferences.responseLanguage || "auto")
        : languageValidation.language;

      const profileId = req.body?.profileId;
      let selectedProfile = null;

      if (profileId !== undefined && profileId !== null) {
        const profileResult = getAuthorizedAIProfile(profileId, req.user?.id);

        if (!profileResult.success) {
          return res.status(profileResult.status).json({
            success: false,
            message: profileResult.message,
          });
        }

        selectedProfile = profileResult.profile;
      }

      const validation = validateConversationId(req.body?.conversationId);

      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: "Invalid conversation ID.",
        });
      }

      const conversationId = validation.id;
      let conversationMessages = [];

      if (conversationId !== null) {
        if (!req.user) {
          return res.status(401).json({
            success: false,
            message: "Please log in to save chat history.",
          });
        }

        const conversation = getOwnedConversation(conversationId, req.user.id);

        if (!conversation) {
          return res.status(404).json({
            success: false,
            message: "Conversation not found.",
          });
        }

        const profileValidation = validateConversationProfile(
          conversation,
          selectedProfile?.id ?? null,
        );

        if (!profileValidation.valid) {
          return res.status(profileValidation.status).json({
            success: false,
            message: profileValidation.message,
          });
        }

        // Load previous messages BEFORE saving the current message.
        conversationMessages = getConversationContext(
          conversationId,
          req.user.id,
        );

        saveUserMessage(conversationId, message);
      }

      const knowledgeContext = await getPublishedKnowledgeContext(message);
      const aiResult = await generateAIResponseWithTelemetry(
        message,
        selectedProfile,
        conversationMessages,
        responseLanguage,
        req.user?.id ?? null,
        knowledgeContext.instruction,
        responsePreferences,
      );

      if (!aiResult.body.success) {
        return res.status(aiResult.status).json(aiResult.body);
      }

      if (knowledgeContext.sources.length) {
        aiResult.body.data.knowledgeSources = knowledgeContext.sources;
      }

      if (conversationId !== null) {
        saveAssistantMessage(conversationId, aiResult.body.data);
      }

      return res.status(aiResult.status).json(aiResult.body);
    } catch (error) {
      next(error);
    }
  },
);

/* POST /api/ai/chat/encrypted */
router.post(
  "/chat/encrypted",
  publicChatLimiter,
  optionalAuthenticateToken,
  async (req, res) => {
    const sessionId = req.get("x-crypto-session-id");
    const sessionKey = getCryptoSessionKey(sessionId);

    if (!sessionKey) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired crypto session.",
      });
    }

    try {
      // Reject an exact encrypted request that has already been seen.
      if (isReplayRequest(sessionId, req.body)) {
        return res.status(409).json(
          encryptJson(
            {
              success: false,
              message: "Duplicate encrypted request rejected.",
            },
            sessionKey,
          ),
        );
      }

      const payload = decryptJson(req.body, sessionKey);

      const languageValidation = validateResponseLanguage(
        payload?.responseLanguage,
      );

      if (!languageValidation.valid) {
        return res.status(400).json(
          encryptJson(
            {
              success: false,
              message:
                "Invalid response language. Supported values: auto, en, mr, hi.",
            },
            sessionKey,
          ),
        );
      }

      const responsePreferences = getUserResponsePreferences(req.user?.id);
      const responseLanguage = languageValidation.language === "auto"
        ? (responsePreferences.responseLanguage || "auto")
        : languageValidation.language;

      const message =
        typeof payload?.message === "string" ? payload.message.trim() : "";

      const profileId = payload?.profileId;
      let selectedProfile = null;

      if (profileId !== undefined && profileId !== null) {
        const profileResult = getAuthorizedAIProfile(profileId, req.user?.id);

        if (!profileResult.success) {
          return res.status(profileResult.status).json(
            encryptJson(
              {
                success: false,
                message: profileResult.message,
              },
              sessionKey,
            ),
          );
        }

        selectedProfile = profileResult.profile;
      }

      if (!validateMessage(message)) {
        return res.status(400).json(
          encryptJson(
            {
              success: false,
              message: `Message is required and must not exceed ${MAX_MESSAGE_LENGTH} characters.`,
            },
            sessionKey,
          ),
        );
      }

      const validation = validateConversationId(payload?.conversationId);

      if (!validation.valid) {
        return res.status(400).json(
          encryptJson(
            {
              success: false,
              message: "Invalid conversation ID.",
            },
            sessionKey,
          ),
        );
      }

      const conversationId = validation.id;
      let conversationMessages = [];

      if (conversationId !== null) {
        if (!req.user) {
          return res.status(401).json(
            encryptJson(
              {
                success: false,
                message: "Please log in to save chat history.",
              },
              sessionKey,
            ),
          );
        }

        const conversation = getOwnedConversation(conversationId, req.user.id);

        if (!conversation) {
          return res.status(404).json(
            encryptJson(
              {
                success: false,
                message: "Conversation not found.",
              },
              sessionKey,
            ),
          );
        }

        const profileValidation = validateConversationProfile(
          conversation,
          selectedProfile?.id ?? null,
        );

        if (!profileValidation.valid) {
          return res.status(profileValidation.status).json(
            encryptJson(
              {
                success: false,
                message: profileValidation.message,
              },
              sessionKey,
            ),
          );
        }
      }

      // Load previous messages belonging to this user.
      conversationMessages = getConversationContext(
        conversationId,
        req.user?.id,
      );

      const knowledgeContext = await getPublishedKnowledgeContext(message);
      const aiResult = await generateAIResponseWithTelemetry(
        message,
        selectedProfile,
        conversationMessages,
        responseLanguage,
        req.user?.id ?? null,
        knowledgeContext.instruction,
        responsePreferences,
      );

      if (!aiResult.body.success) {
        return res
          .status(aiResult.status)
          .json(encryptJson(aiResult.body, sessionKey));
      }

      if (knowledgeContext.sources.length) {
        aiResult.body.data.knowledgeSources = knowledgeContext.sources;
      }

      if (conversationId !== null) {
        saveUserMessage(conversationId, message);
        saveAssistantMessage(conversationId, aiResult.body.data);
      }

      return res
        .status(aiResult.status)
        .json(encryptJson(aiResult.body, sessionKey));
    } catch (error) {
      console.error("Encrypted AI chat request failed:", {
        name: error.name,
        message: error.message,
      });

      try {
        return res.status(400).json(
          encryptJson(
            {
              success: false,
              message: "Unable to process encrypted chat request.",
            },
            sessionKey,
          ),
        );
      } catch {
        return res.status(400).json({
          success: false,
          message: "Unable to process encrypted chat request.",
        });
      }
    }
  },
);

/* GET /api/ai/profiles - List AI profiles available to the logged-in user */
router.get("/profiles", authMiddleware, (req, res, next) => {
  try {
    const profiles = db
      .prepare(
        `
      SELECT
        ap.id,
        ap.workspace_id,
        ap.name,
        ap.model,
        p.name AS provider_name
      FROM ai_profiles ap
      JOIN ai_providers p ON p.id = ap.provider_id
      WHERE ap.is_enabled = 1
        AND p.is_enabled = 1
        AND (
          EXISTS (
            SELECT 1
            FROM workspace_members wm
            WHERE wm.workspace_id = ap.workspace_id
              AND wm.user_id = ?
          )
          OR EXISTS (
            SELECT 1
            FROM workspaces w
            WHERE w.id = ap.workspace_id
              AND w.owner_user_id = ?
          )
        )
      ORDER BY ap.name COLLATE NOCASE ASC, ap.id ASC
    `,
      )
      .all(req.user.id, req.user.id);

    return res.status(200).json({
      success: true,
      message: "Available AI Profiles retrieved successfully.",
      data: profiles,
    });
  } catch (error) {
    next(error);
  }
});

export default router;