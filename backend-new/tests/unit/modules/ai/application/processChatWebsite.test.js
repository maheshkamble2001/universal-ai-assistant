import test from "node:test";
import assert from "node:assert/strict";
import { processChatWebsite, analyzeChatWebsite } from "../../../../../src/modules/ai/application/processChatWebsite.js";

test("returns null when no website URL is supplied", async () => {
  assert.equal(await processChatWebsite({}), null);
  assert.equal(await processChatWebsite({ rawWebsiteUrl: "  " }), null);
});

test("validates a public HTTPS URL and preserves website metadata and lifecycle events", async () => {
  const events = [];
  const website = await processChatWebsite({
    rawWebsiteUrl: "https://example.com/docs?ref=chat",
    recordEvent: async (...event) => events.push(event),
  });
  assert.deepEqual(website, {
    url: "https://example.com/docs?ref=chat",
    displayUrl: "https://example.com/docs",
    host: "example.com",
  });
  assert.deepEqual(events.map(([action, outcome]) => [action, outcome]), [
    ["ai.chat.website.received", "SUCCESS"],
    ["ai.chat.website.validated", "SUCCESS"],
  ]);
});

test("rejects invalid and private website URLs with the existing API error contract", async () => {
  const events = [];
  await assert.rejects(
    processChatWebsite({
      rawWebsiteUrl: "http://localhost",
      recordEvent: async (...event) => events.push(event),
    }),
    (error) => error.code === "CHAT_WEBSITE_URL_INVALID"
      && error.statusCode === 400
      && error.message.includes("Private or local addresses"),
  );
  assert.equal(events[0][0], "ai.chat.website.validation_failed");
  assert.equal(events[0][1], "FAILURE");
});

test("keeps validation audit failures best-effort", async () => {
  const website = await processChatWebsite({
    rawWebsiteUrl: "https://example.com",
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.equal(website.host, "example.com");
});

test("analyzes a website and returns the existing Main AI document shape", async () => {
  const events = [];
  let received;
  const document = await analyzeChatWebsite({
    website: { url: "https://example.com", host: "example.com" },
    question: "Summarize this page",
    responseLanguage: "en",
    mainAIService: {
      analyzeWebsite: async (input) => {
        received = input;
        return { analysis: "Page summary", provider: "anthropic", model: "claude-haiku-5-5" };
      },
    },
    recordEvent: async (...event) => events.push(event),
  });
  assert.deepEqual(received, {
    url: "https://example.com",
    question: "Summarize this page",
    responseLanguage: "en",
  });
  assert.deepEqual(document, {
    fileName: "example.com",
    mimeType: "text/plain",
    text: "Page summary",
    inputType: "website_analysis",
  });
  assert.deepEqual(events.map(([action, outcome]) => [action, outcome]), [
    ["ai.chat.website.retrieval_started", "STARTED"],
    ["ai.chat.website.retrieval_completed", "SUCCESS"],
  ]);
  assert.equal(events[1][2].extractedCharacters, 12);
  assert.equal(events[1][2].provider, "anthropic");
  assert.equal(events[1][2].model, "claude-haiku-5-5");
});

test("records website retrieval failures and rethrows the original error", async () => {
  const events = [];
  const failure = Object.assign(new Error("Website unavailable"), { code: "AI_WEBSITE_UNAVAILABLE" });
  await assert.rejects(
    analyzeChatWebsite({
      website: { url: "https://example.com", host: "example.com" },
      mainAIService: { analyzeWebsite: async () => { throw failure; } },
      recordEvent: async (...event) => events.push(event),
    }),
    (error) => error === failure,
  );
  assert.equal(events[0][0], "ai.chat.website.retrieval_started");
  assert.equal(events[1][0], "ai.chat.website.retrieval_failed");
  assert.equal(events[1][2].code, "AI_WEBSITE_UNAVAILABLE");
});

test("returns null without attempting analysis when no website was supplied", async () => {
  assert.equal(await analyzeChatWebsite({ mainAIService: null }), null);
});
