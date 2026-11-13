import express from "express";
import rateLimit from "express-rate-limit";
import { createHash } from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import db from "../../config/database.js";
import { decryptApiKey } from "../../utils/aiProviderEncryption.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { getCryptoSessionKey } from "../../services/cryptoSessionStore.js";
import { encryptJson, decryptJson } from "../../utils/crypto.js";
import { validateProviderUrl } from "../../utils/providerUrlSecurity.js";
import { sendConfiguredProviderMessage } from "../../utils/configuredProviderRequest.js";

const router = express.Router();

function optionalAuthenticateToken(req, res, next) {
  const authHeader = req.get("Authorization");

  if (!authHeader) {
    return next();
  }

  return authMiddleware(req, res, next);
}

const MAX_MESSAGE_LENGTH = 4000;
const REQUEST_TIMEOUT_MS = 30000;
const MAX_OUTPUT_TOKENS = 2048;

const MAX_CONTEXT_MESSAGES = 15;
const MAX_CONTEXT_MESSAGE_CHARS = 4000;
const MAX_CONTEXT_TOTAL_CHARS = 20000;

const REPLAY_WINDOW_MS = 5 * 60 * 1000;
const MAX_REPLAY_ENTRIES = 10000;

const processedEncryptedRequests = new Map();

const SUPPORTED_RESPONSE_LANGUAGES = ["auto", "en", "mr", "hi"];

function validateResponseLanguage(value) {
  if (value === undefined || value === null) {
    return {
      valid: true,
      language: "auto",
    };
  }

  if (
    typeof value !== "string" ||
    !SUPPORTED_RESPONSE_LANGUAGES.includes(value)
  ) {
    return {
      valid: false,
      language: null,
    };
  }

  return {
    valid: true,
    language: value,
  };
}

function isReplayRequest(sessionId, encryptedPayload) {
  const now = Date.now();

  // Remove expired replay records.
  for (const [key, expiresAt] of processedEncryptedRequests) {
    if (expiresAt <= now) {
      processedEncryptedRequests.delete(key);
    }
  }

  // Fingerprint the encrypted envelope.
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        version: encryptedPayload?.version,
        iv: encryptedPayload?.iv,
        ciphertext: encryptedPayload?.ciphertext,
        tag: encryptedPayload?.tag,
      }),
    )
    .digest("hex");

  const replayKey = `${sessionId}:${fingerprint}`;

  if (processedEncryptedRequests.has(replayKey)) {
    return true;
  }

  // Limit memory usage.
  while (processedEncryptedRequests.size >= MAX_REPLAY_ENTRIES) {
    const oldestKey = processedEncryptedRequests.keys().next().value;

    if (oldestKey === undefined) {
      break;
    }

    processedEncryptedRequests.delete(oldestKey);
  }

  processedEncryptedRequests.set(replayKey, now + REPLAY_WINDOW_MS);

  return false;
}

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

async function sendGeminiMessage(
  message,
  apiKey,
  model,
  conversationMessages = [],
  responseLanguage = "auto",
) {
  let timeout;

  try {
    const ai = new GoogleGenAI({ apiKey });

    const contents = [
      ...conversationMessages.map((item) => ({
        role: item.role === "assistant" ? "model" : "user",
        parts: [{ text: item.content }],
      })),
      {
        role: "user",
        parts: [{ text: message }],
      },
    ];

    const request = ai.models.generateContent({
      model,
      contents,
      config: {
        maxOutputTokens: MAX_OUTPUT_TOKENS,
      },
      systemInstruction: {
        parts: [
          {
            text: {
              auto: "Respond in the same language as the latest user message. If the user mixes languages, respond naturally in the dominant language.",
              en: "Always respond in English, regardless of the language used by the user.",
              mr: "Always respond in Marathi (मराठी), regardless of the language used by the user.",
              hi: "Always respond in Hindi (हिन्दी), regardless of the language used by the user.",
            }[responseLanguage],
          },
        ],
      },
    });

    const timeoutPromise = new Promise((_, reject) => {
      timeout = setTimeout(() => {
        const error = new Error("Gemini request timed out.");
        error.name = "TimeoutError";
        reject(error);
      }, REQUEST_TIMEOUT_MS);
    });

    const response = await Promise.race([request, timeoutPromise]);
    const reply = typeof response.text === "string" ? response.text.trim() : "";

    if (!reply) {
      return {
        success: false,
        status: 502,
        message: "Gemini returned no text response.",
      };
    }

    return {
      success: true,
      status: 200,
      data: {
        provider: "Google Gemini",
        model,
        reply,
      },
    };
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return {
        success: false,
        status: 504,
        message: "Gemini request timed out.",
      };
    }

    console.error("Gemini API request failed:", {
      name: error.name,
      status: error.status || error.statusCode || null,
      code: error.code || null,
    });

    return {
      success: false,
      status: 502,
      message:
        "Gemini request failed. Check the API key, model, quota, and network connection.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function readJsonResponseLimited(response, maxBytes = 1024 * 1024) {
  if (!response.body) {
    throw new Error("AI provider returned an empty response body.");
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error("AI provider response exceeded the size limit.");
      }

      chunks.push(value);
    }
  } catch (error) {
    try {
      await reader.cancel();
    } catch {
      // Ignore cancellation errors.
    }

    throw error;
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;

  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const text = new TextDecoder("utf-8", { fatal: true }).decode(combined);
  return JSON.parse(text);
}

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

function getEnabledProvider() {
  return db
    .prepare(
      `
      SELECT
        id,
        name,
        provider_type,
        base_url,
        encrypted_api_key,
        encryption_iv,
        encryption_auth_tag,
        default_model
      FROM ai_providers
      WHERE is_enabled = 1
      ORDER BY id DESC
      LIMIT 1
      `,
    )
    .get();
}

async function generateAIResponse(
  message,
  profile = null,
  conversationMessages = [],
  responseLanguage = "auto",
) {
  // When a profile is explicitly selected, use only that profile's
  // configured provider and model.
  if (profile) {
    const result = await sendConfiguredProviderMessage(
      profile,
      message,
      profile.model,
      profile.system_instructions,
      conversationMessages,
      responseLanguage,
    );

    if (!result.success) {
      console.error("Selected AI profile request failed:", {
        profileId: profile.id,
        providerId: profile.provider_id,
        model: profile.model,
        status: result.status,
        message: result.message,
      });

      return {
        status: result.status,
        body: {
          success: false,
          message: result.message,
        },
      };
    }

    return {
      status: 200,
      body: {
        success: true,
        message: "AI response generated successfully.",
        data: result.data,
      },
    };
  }

  // Preserve the existing default behavior.
  let geminiError = null;
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiApiKey) {
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

    const result = await sendGeminiMessage(
      message,
      geminiApiKey,
      model,
      conversationMessages,
      responseLanguage,
    );

    if (result.success) {
      return {
        status: 200,
        body: {
          success: true,
          message: "AI response generated successfully.",
          data: result.data,
        },
      };
    }

    geminiError = result;
    console.warn("Gemini failed; trying the configured database provider.");
  }

  const provider = getEnabledProvider();

  if (!provider) {
    return {
      status: geminiError?.status || 400,
      body: {
        success: false,
        message:
          geminiError?.message ||
          "No AI provider is configured. Configure Gemini in backend/.env or enable an AI provider in the admin panel.",
      },
    };
  }

  const result = await sendConfiguredProviderMessage(
    provider,
    message,
    undefined,
    "",
    conversationMessages,
    responseLanguage,
  );

  if (!result.success) {
    return {
      status: result.status,
      body: {
        success: false,
        message: result.message,
      },
    };
  }

  return {
    status: 200,
    body: {
      success: true,
      message: "AI response generated successfully.",
      data: result.data,
    },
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

function validateMessage(message) {
  return (
    typeof message === "string" &&
    message.trim().length > 0 &&
    message.trim().length <= MAX_MESSAGE_LENGTH
  );
}

function validateConversationId(rawId) {
  if (rawId === undefined || rawId === null) {
    return { valid: true, id: null };
  }

  const id = Number(rawId);

  if (!Number.isSafeInteger(id) || id < 1) {
    return { valid: false, id: null };
  }

  return { valid: true, id };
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

      const responseLanguage = languageValidation.language;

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

      const aiResult = await generateAIResponse(
        message,
        selectedProfile,
        conversationMessages,
        responseLanguage,
      );

      if (!aiResult.body.success) {
        return res.status(aiResult.status).json(aiResult.body);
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

      const responseLanguage = languageValidation.language;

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
        req.user.id,
      );

      const aiResult = await generateAIResponse(
        message,
        selectedProfile,
        conversationMessages,
        responseLanguage,
      );

      if (!aiResult.body.success) {
        return res
          .status(aiResult.status)
          .json(encryptJson(aiResult.body, sessionKey));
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
