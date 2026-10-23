
import express from "express";
import rateLimit from "express-rate-limit";
import { createHash } from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import db from "../config/database.js";
import { decryptApiKey } from "../utils/aiProviderEncryption.js";
import { authenticateToken } from "../middleware/authMiddleware.js";
import { getCryptoSessionKey } from "../services/cryptoSessionStore.js";
import { encryptJson, decryptJson } from "../utils/crypto.js";

const router = express.Router();

function optionalAuthenticateToken(req, res, next) {
  const authHeader = req.get("Authorization");

  if (!authHeader) {
    return next();
  }

  return authenticateToken(req, res, next);
}

const MAX_MESSAGE_LENGTH = 4000;
const REQUEST_TIMEOUT_MS = 30000;
const MAX_OUTPUT_TOKENS = 2048;

const REPLAY_WINDOW_MS = 5 * 60 * 1000;
const MAX_REPLAY_ENTRIES = 10000;

const processedEncryptedRequests = new Map();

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

  processedEncryptedRequests.set(
    replayKey,
    now + REPLAY_WINDOW_MS,
  );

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

async function sendGeminiMessage(message, apiKey, model) {
  let timeout;

  try {
    const ai = new GoogleGenAI({ apiKey });

    const request = ai.models.generateContent({
      model,
      contents: message,
      config: {
        maxOutputTokens: MAX_OUTPUT_TOKENS,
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
    const reply =
      typeof response.text === "string" ? response.text.trim() : "";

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
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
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

async function sendConfiguredProviderMessage(provider, message) {
  if (!provider.base_url || !provider.default_model) {
    return {
      success: false,
      status: 400,
      message: "The selected AI provider is not fully configured.",
    };
  }

  const baseUrl = provider.base_url.replace(/\/+$/, "");

  const headers = {
    "Content-Type": "application/json",
  };

  if (provider.provider_type === "external") {
    if (
      !provider.encrypted_api_key ||
      !provider.encryption_iv ||
      !provider.encryption_auth_tag
    ) {
      return {
        success: false,
        status: 400,
        message: "The selected provider has no API key configured.",
      };
    }

    let apiKey;

    try {
      apiKey = decryptApiKey({
        encryptedApiKey: provider.encrypted_api_key,
        iv: provider.encryption_iv,
        authTag: provider.encryption_auth_tag,
      });
    } catch {
      console.error("AI provider key decryption failed:", {
        providerId: provider.id,
      });

      return {
        success: false,
        status: 500,
        message: "Unable to use the configured AI provider.",
      };
    }

    headers.Authorization = `Bearer ${apiKey}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  );

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: provider.default_model,
        messages: [{ role: "user", content: message }],
        max_tokens: MAX_OUTPUT_TOKENS,
      }),
      signal: controller.signal,
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      console.error("Configured AI provider request failed:", {
        providerId: provider.id,
        status: response.status,
        errorCode: result?.error?.code || null,
        errorType: result?.error?.type || null,
      });

      return {
        success: false,
        status: 502,
        message: "AI provider request failed. Check provider settings.",
      };
    }

    const reply = result?.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      return {
        success: false,
        status: 502,
        message: "The AI provider returned an unexpected response.",
      };
    }

    return {
      success: true,
      status: 200,
      data: {
        provider: provider.name,
        model: provider.default_model,
        reply: reply.trim(),
      },
    };
  } catch (error) {
    if (error.name === "AbortError") {
      return {
        success: false,
        status: 504,
        message: "AI provider request timed out.",
      };
    }

    console.error("Configured AI provider connection error:", {
      providerId: provider.id,
      name: error.name,
      code: error.cause?.code || null,
    });

    return {
      success: false,
      status: 502,
      message: "Unable to connect to the configured AI provider.",
    };
  } finally {
    clearTimeout(timeout);
  }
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

async function generateAIResponse(message) {
  let geminiError = null;

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiApiKey) {
    const model =
      process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

    const result = await sendGeminiMessage(
      message,
      geminiApiKey,
      model,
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

  const result = await sendConfiguredProviderMessage(provider, message);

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
  ).run(
    conversationId,
    data.reply,
    data.provider ?? null,
    data.model ?? null,
  );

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
      SELECT id
      FROM conversations
      WHERE id = ? AND user_id = ?
      `,
    )
    .get(conversationId, userId);
}

/* POST /api/ai/conversations */
router.post("/conversations", authenticateToken, (req, res, next) => {
  try {
    const result = db
      .prepare(
        `
        INSERT INTO conversations (user_id, title)
        VALUES (?, ?)
        `,
      )
      .run(req.user.id, "New Chat");

    const conversation = db
      .prepare(
        `
        SELECT id, title, created_at, updated_at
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
router.get("/conversations", authenticateToken, (req, res, next) => {
  try {
    const conversations = db
      .prepare(
        `
        SELECT
          c.id,
          c.title,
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
router.get(
  "/conversations/:id/messages",
  authenticateToken,
  (req, res, next) => {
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
  },
);

/* DELETE /api/ai/conversations/:id */
router.delete(
  "/conversations/:id",
  authenticateToken,
  (req, res, next) => {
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
  },
);

/* POST /api/ai/chat - normal JSON chat */
router.post(
  "/chat",
  publicChatLimiter,
  optionalAuthenticateToken,
  async (req, res, next) => {
    try {
      const message =
        typeof req.body?.message === "string"
          ? req.body.message.trim()
          : "";

      if (!validateMessage(message)) {
        return res.status(400).json({
          success: false,
          message: `Message is required and must not exceed ${MAX_MESSAGE_LENGTH} characters.`,
        });
      }

      const validation = validateConversationId(req.body?.conversationId);

      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: "Invalid conversation ID.",
        });
      }

      const conversationId = validation.id;

      if (conversationId !== null) {
        if (!req.user) {
          return res.status(401).json({
            success: false,
            message: "Please log in to save chat history.",
          });
        }

        if (!getOwnedConversation(conversationId, req.user.id)) {
          return res.status(404).json({
            success: false,
            message: "Conversation not found.",
          });
        }

        saveUserMessage(conversationId, message);
      }

      const aiResult = await generateAIResponse(message);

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

      const message =
        typeof payload?.message === "string"
          ? payload.message.trim()
          : "";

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

        if (!getOwnedConversation(conversationId, req.user.id)) {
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
      }

      const aiResult = await generateAIResponse(message);

      if (!aiResult.body.success) {
        return res.status(aiResult.status).json(
          encryptJson(aiResult.body, sessionKey),
        );
      }

      if (conversationId !== null) {
        saveUserMessage(conversationId, message);
        saveAssistantMessage(conversationId, aiResult.body.data);
      }

      return res.status(aiResult.status).json(
        encryptJson(aiResult.body, sessionKey),
      );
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

export default router;
