import assert from "node:assert/strict";
import test from "node:test";

import { createAIProviderOrchestrator } from "./aiProviderOrchestrator.js";

async function withGeminiEnvironment(values, run) {
  const previous = new Map();

  for (const [key, value] of Object.entries(values)) {
    previous.set(key, process.env[key]);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  try {
    await run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

function createDatabase(provider = null) {
  let queryCount = 0;

  return {
    prepare(sql) {
      queryCount += 1;
      assert.match(sql, /FROM ai_providers/);
      return {
        get() {
          return provider;
        },
      };
    },
    get queryCount() {
      return queryCount;
    },
  };
}

function createGeminiClient(generateContent) {
  return class FakeGeminiClient {
    constructor(options) {
      this.apiKey = options.apiKey;
      this.models = { generateContent };
    }
  };
}

test("returns a Gemini response and forwards conversation and language context", async () => {
  await withGeminiEnvironment(
    { GEMINI_API_KEY: "test-gemini-key", GEMINI_MODEL: "test-model" },
    async () => {
      let requestOptions;
      const database = createDatabase();
      const GeminiClient = createGeminiClient(async (options) => {
        requestOptions = options;
        return { text: "  नमस्कार  " };
      });
      const generateAIResponse = createAIProviderOrchestrator({
        database,
        GeminiClient,
      });

      const result = await generateAIResponse(
        "नमस्कार",
        null,
        [{ role: "assistant", content: "Hello" }],
        "mr",
        "Published knowledge excerpt: local test context.",
      );

      assert.equal(result.status, 200);
      assert.equal(result.body.success, true);
      assert.equal(result.body.data.reply, "नमस्कार");
      assert.equal(result.body.data.provider, "Google Gemini");
      assert.equal(result.body.data.model, "test-model");
      assert.equal(requestOptions.contents[0].role, "model");
      assert.equal(requestOptions.contents[0].parts[0].text, "Hello");
      assert.equal(requestOptions.contents[1].parts[0].text, "नमस्कार");
      assert.match(
        requestOptions.systemInstruction.parts[0].text,
        /Marathi/,
      );
      assert.match(
        requestOptions.systemInstruction.parts[0].text,
        /Published knowledge excerpt: local test context/,
      );
      assert.equal(database.queryCount, 0);
    },
  );
});

test("falls back to the enabled database provider when Gemini fails", async () => {
  await withGeminiEnvironment(
    { GEMINI_API_KEY: "test-gemini-key", GEMINI_MODEL: undefined },
    async () => {
      const provider = { id: 7, name: "Fallback provider" };
      const database = createDatabase(provider);
      const providerCalls = [];
      const GeminiClient = createGeminiClient(async () => {
        throw new Error("Gemini unavailable");
      });
      const generateAIResponse = createAIProviderOrchestrator({
        database,
        GeminiClient,
        sendProviderMessage: async (...args) => {
          providerCalls.push(args);
          return {
            success: true,
            data: { provider: "Fallback provider", reply: "Fallback reply" },
          };
        },
      });

      const result = await generateAIResponse("hello");

      assert.equal(result.status, 200);
      assert.equal(result.body.data.reply, "Fallback reply");
      assert.equal(database.queryCount, 1);
      assert.equal(providerCalls.length, 1);
      assert.equal(providerCalls[0][0], provider);
      assert.equal(providerCalls[0][1], "hello");
      assert.equal(providerCalls[0][2], undefined);
    },
  );
});

test("uses the enabled database provider when Gemini is not configured", async () => {
  await withGeminiEnvironment(
    { GEMINI_API_KEY: undefined, GEMINI_MODEL: undefined },
    async () => {
      const provider = { id: 9, name: "Configured provider" };
      const database = createDatabase(provider);
      let geminiCalled = false;
      const GeminiClient = createGeminiClient(async () => {
        geminiCalled = true;
        return { text: "unexpected" };
      });
      const generateAIResponse = createAIProviderOrchestrator({
        database,
        GeminiClient,
        sendProviderMessage: async () => ({
          success: true,
          data: { provider: "Configured provider", reply: "Provider reply" },
        }),
      });

      const result = await generateAIResponse("hello");

      assert.equal(result.status, 200);
      assert.equal(result.body.data.reply, "Provider reply");
      assert.equal(geminiCalled, false);
      assert.equal(database.queryCount, 1);
    },
  );
});

test("returns a Gemini error when Gemini fails and no fallback provider exists", async () => {
  await withGeminiEnvironment(
    { GEMINI_API_KEY: "test-gemini-key" },
    async () => {
      const database = createDatabase(null);
      const GeminiClient = createGeminiClient(async () => {
        throw new Error("Gemini unavailable");
      });
      const generateAIResponse = createAIProviderOrchestrator({
        database,
        GeminiClient,
      });

      const result = await generateAIResponse("hello");

      assert.equal(result.status, 502);
      assert.equal(result.body.success, false);
      assert.match(result.body.message, /Gemini request failed/);
      assert.equal(database.queryCount, 1);
    },
  );
});

test("an explicitly selected profile never falls back to another provider", async () => {
  await withGeminiEnvironment(
    { GEMINI_API_KEY: "test-gemini-key" },
    async () => {
      const database = createDatabase({ id: 99 });
      const profile = {
        id: 3,
        provider_id: 4,
        model: "profile-model",
        system_instructions: "Profile instructions",
      };
      const providerCalls = [];
      const GeminiClient = createGeminiClient(async () => {
        throw new Error("Gemini must not be called for a selected profile");
      });
      const generateAIResponse = createAIProviderOrchestrator({
        database,
        GeminiClient,
        sendProviderMessage: async (...args) => {
          providerCalls.push(args);
          return {
            success: false,
            status: 503,
            message: "Selected profile provider unavailable.",
          };
        },
      });

      const result = await generateAIResponse("hello", profile, [], "en", "Published knowledge excerpt: profile context.");

      assert.equal(result.status, 503);
      assert.equal(result.body.success, false);
      assert.equal(
        result.body.message,
        "Selected profile provider unavailable.",
      );
      assert.equal(providerCalls.length, 1);
      assert.equal(providerCalls[0][0], profile);
      assert.equal(providerCalls[0][2], "profile-model");
      assert.match(providerCalls[0][3], /Profile instructions/);
      assert.match(providerCalls[0][3], /Published knowledge excerpt: profile context/);
      assert.equal(database.queryCount, 0);
    },
  );
});


test("returns a timeout response when Gemini exceeds the configured deadline", async () => {
  await withGeminiEnvironment(
    { GEMINI_API_KEY: "test-gemini-key" },
    async () => {
      const database = createDatabase(null);
      const GeminiClient = createGeminiClient(
        () => new Promise(() => {}),
      );
      const generateAIResponse = createAIProviderOrchestrator({
        database,
        GeminiClient,
        timeoutMs: 5,
      });

      const result = await generateAIResponse("hello");

      assert.equal(result.status, 504);
      assert.equal(result.body.success, false);
      assert.equal(result.body.message, "Gemini request timed out.");
      assert.equal(database.queryCount, 1);
    },
  );
});

test("returns a clear error when Gemini responds without text", async () => {
  await withGeminiEnvironment(
    { GEMINI_API_KEY: "test-gemini-key" },
    async () => {
      const database = createDatabase(null);
      const GeminiClient = createGeminiClient(async () => ({ text: "   " }));
      const generateAIResponse = createAIProviderOrchestrator({
        database,
        GeminiClient,
      });

      const result = await generateAIResponse("hello");

      assert.equal(result.status, 502);
      assert.equal(result.body.success, false);
      assert.equal(
        result.body.message,
        "Gemini returned no text response.",
      );
      assert.equal(database.queryCount, 1);
    },
  );
});

test("returns the configured provider error when fallback provider fails", async () => {
  await withGeminiEnvironment(
    { GEMINI_API_KEY: undefined, GEMINI_MODEL: undefined },
    async () => {
      const database = createDatabase({ id: 11, name: "Unavailable provider" });
      const generateAIResponse = createAIProviderOrchestrator({
        database,
        sendProviderMessage: async () => ({
          success: false,
          status: 504,
          message: "AI provider request timed out.",
        }),
      });

      const result = await generateAIResponse("hello");

      assert.equal(result.status, 504);
      assert.equal(result.body.success, false);
      assert.equal(
        result.body.message,
        "AI provider request timed out.",
      );
      assert.equal(database.queryCount, 1);
    },
  );
});
