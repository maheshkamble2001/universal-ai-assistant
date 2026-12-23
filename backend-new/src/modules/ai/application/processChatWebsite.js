import { parsePublicWebsiteUrl } from "../infrastructure/chat-parsers/websiteParser.js";

async function recordSafely(recordEvent, action, outcome, details = {}) {
  try { await recordEvent(action, outcome, details); }
  catch { /* website audit must never interrupt Chat AI */ }
}

export async function processChatWebsite({
  rawWebsiteUrl,
  recordEvent = async () => {},
  parseUrl = parsePublicWebsiteUrl,
} = {}) {
  if (rawWebsiteUrl === undefined || rawWebsiteUrl === null || !String(rawWebsiteUrl).trim()) {
    return null;
  }

  const parsedWebsite = parseUrl(rawWebsiteUrl);
  if (!parsedWebsite?.valid) {
    await recordSafely(recordEvent, "ai.chat.website.validation_failed", "FAILURE", {
      code: "CHAT_WEBSITE_URL_INVALID",
      host: parsedWebsite?.host || null,
    });
    throw Object.assign(
      new Error("Enter a valid public HTTPS website URL (maximum 2048 characters). Private or local addresses are not supported."),
      { code: "CHAT_WEBSITE_URL_INVALID", statusCode: 400 },
    );
  }

  const website = {
    url: parsedWebsite.url,
    displayUrl: parsedWebsite.displayUrl,
    host: parsedWebsite.host,
  };
  await recordSafely(recordEvent, "ai.chat.website.received", "SUCCESS", {
    inputType: "website_url",
    host: parsedWebsite.host,
  });
  await recordSafely(recordEvent, "ai.chat.website.validated", "SUCCESS", {
    inputType: "website_url",
    host: parsedWebsite.host,
  });
  return website;
}

export async function analyzeChatWebsite({
  website,
  question,
  responseLanguage,
  mainAIService,
  recordEvent = async () => {},
  startedAt = Date.now(),
} = {}) {
  if (!website) return null;
  if (!mainAIService || typeof mainAIService.analyzeWebsite !== "function") {
    throw new TypeError("Main AI website analysis service is required.");
  }

  await recordSafely(recordEvent, "ai.chat.website.retrieval_started", "STARTED", {
    host: website.host,
  });
  try {
    const result = await mainAIService.analyzeWebsite({
      url: website.url,
      question,
      responseLanguage,
    });
    const document = {
      fileName: website.host,
      mimeType: "text/plain",
      text: result.analysis,
      inputType: "website_analysis",
    };
    await recordSafely(recordEvent, "ai.chat.website.retrieval_completed", "SUCCESS", {
      host: website.host,
      extractedCharacters: result.analysis.length,
      provider: result.provider,
      model: result.model,
      durationMs: Date.now() - startedAt,
    });
    return document;
  } catch (error) {
    await recordSafely(recordEvent, "ai.chat.website.retrieval_failed", "FAILURE", {
      host: website.host,
      code: error?.code || "AI_WEBSITE_ANALYSIS_FAILED",
      durationMs: Date.now() - startedAt,
    });
    throw error;
  }
}
