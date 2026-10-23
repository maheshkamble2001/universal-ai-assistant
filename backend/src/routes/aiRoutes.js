import express from "express";
import rateLimit from "express-rate-limit";
import { GoogleGenAI } from "@google/genai";
import db from "../config/database.js";
import { decryptApiKey } from "../utils/aiProviderEncryption.js";
import { authenticateToken } from "../middleware/authMiddleware.js";

const router = express.Router();

function optionalAuthenticateToken(req, res, next) {
  const authHeader = req.get("Authorization");

  // Login नसल्यास public chat चालू ठेवा
  if (!authHeader) {
    return next();
  }

  // Token दिला असेल तर त्याची validity तपासा
  return authenticateToken(req, res, next);
}

const MAX_MESSAGE_LENGTH = 4000;
const REQUEST_TIMEOUT_MS = 30000;
const MAX_OUTPUT_TOKENS = 2048;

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

// Send a request to Google Gemini.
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

// Send a request to an enabled OpenAI-compatible provider.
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
    } catch (error) {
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

  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: provider.default_model,
        messages: [
          {
            role: "user",
            content: message,
          },
        ],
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

// Get the most recently enabled database provider.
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

/* POST /api/ai/conversations
   Create a new conversation for the logged-in user. */
router.post("/conversations", authenticateToken, (req, res, next) => {
  try {
    const title = "New Chat";

    const result = db
      .prepare(
        `
        INSERT INTO conversations (user_id, title)
        VALUES (?, ?)
      `,
      )
      .run(req.user.id, title);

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

/* GET /api/ai/conversations
   List only the logged-in user's conversations. */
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

/* GET /api/ai/conversations/:id/messages
   Retrieve messages only if the conversation belongs to this user. */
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
        data: {
          conversation,
          messages,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

/* DELETE /api/ai/conversations/:id
   Delete only the logged-in user's conversation. */
router.delete("/conversations/:id", authenticateToken, (req, res, next) => {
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

// POST /api/ai/chat
// Public endpoint: login is not required.
router.post(
  "/chat",
  publicChatLimiter,
  optionalAuthenticateToken,
  async (req, res, next) => {
    try {
      const message =
        typeof req.body?.message === "string" ? req.body.message.trim() : "";

      let conversationId = null;

      if (req.body?.conversationId !== undefined) {
        const id = Number(req.body.conversationId);

        if (!Number.isSafeInteger(id) || id < 1) {
          return res.status(400).json({
            success: false,
            message: "Invalid conversation ID.",
          });
        }

        if (!req.user) {
          return res.status(401).json({
            success: false,
            message: "Please log in to save chat history.",
          });
        }

        const conversation = db
          .prepare(
            `
    SELECT id
    FROM conversations
    WHERE id = ? AND user_id = ?
  `,
          )
          .get(id, req.user.id);

        if (!conversation) {
          return res.status(404).json({
            success: false,
            message: "Conversation not found.",
          });
        }

        conversationId = conversation.id;
        saveUserMessage(conversationId, message);
      }

      if (!message || message.length > MAX_MESSAGE_LENGTH) {
        return res.status(400).json({
          success: false,
          message: `Message is required and must not exceed ${MAX_MESSAGE_LENGTH} characters.`,
        });
      }

      let geminiError = null;

      // Priority 1: Gemini server-side API key.
      const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

      if (geminiApiKey) {
        const model =
          process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

        const result = await sendGeminiMessage(message, geminiApiKey, model);

        if (result.success) {
          if (conversationId) {
            saveAssistantMessage(conversationId, result.data);
          }

          return res.status(200).json({
            success: true,
            message: "AI response generated successfully.",
            data: result.data,
          });
        }
        geminiError = result;

        console.warn("Gemini failed; trying the configured database provider.");
      }

      // Priority 2: Enabled database provider.
      const provider = getEnabledProvider();

      if (!provider) {
        return res.status(geminiError?.status || 400).json({
          success: false,
          message:
            geminiError?.message ||
            "No AI provider is configured. Configure Gemini in backend/.env or enable an AI provider in the admin panel.",
        });
      }

      const providerResult = await sendConfiguredProviderMessage(
        provider,
        message,
      );

      if (!providerResult.success) {
        return res.status(providerResult.status).json({
          success: false,
          message: providerResult.message,
        });
      }
      if (conversationId) {
        saveAssistantMessage(conversationId, providerResult.data);
      }

      return res.status(200).json({
        success: true,
        message: "AI response generated successfully.",
        data: providerResult.data,
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
