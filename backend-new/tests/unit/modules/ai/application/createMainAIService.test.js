import test from "node:test";
import assert from "node:assert/strict";
import { createMainAIService, resolveMainAIConfig } from "../../../../../src/modules/ai/application/createMainAIService.js";

test("resolves Claude Haiku 5.5 as Main AI without exposing its API key", async () => {
  const env = { ANTHROPIC_API_KEY: "unit-test-secret" };
  const config = resolveMainAIConfig({ env });
  assert.equal(config.providerId, "anthropic");
  assert.equal(config.model, "claude-haiku-5-5");
  assert.equal(config.apiKeyConfigured, true);
  const status = await createMainAIService({ env }).getStatus();
  assert.equal(status.provider, "Anthropic Claude");
  assert.equal(status.model, "claude-haiku-5-5");
  assert.equal(status.configured, true);
  assert.equal(JSON.stringify(status).includes("unit-test-secret"), false);
});

test("pins Main AI to the official Haiku 5.5 API model ID and ignores unsupported overrides", () => {
  const config = resolveMainAIConfig({ env: { ANTHROPIC_API_KEY: "key", ANTHROPIC_MAIN_AI_MODEL: "some-other-model" } });
  assert.equal(config.model, "claude-haiku-5-5");
});

test("generates chat through Claude Haiku adapter with conversation and adaptive medium thinking", async () => {
  let request;
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "test-key" },
    generateInteraction: async (args) => {
      request = args;
      return { text: "नमस्कार! मी तुमचा Main AI आहे.", interactionId: "msg-1", usage: { outputTokens: 18 } };
    },
  });
  const result = await service.generate({
    message: "नमस्कार",
    conversationMessages: [{ role: "user", content: "Hi" }, { role: "assistant", content: "Hello" }],
    responseLanguage: "mr",
  });
  assert.equal(request.model, "claude-haiku-5-5");
  assert.equal(request.apiKey, "test-key");
  assert.equal(request.maxOutputTokens, 8000);
  assert.equal(request.thinkingLevel, "medium");
  assert.match(request.input, /Marathi/);
  assert.match(request.input, /You are Aether, the AI assistant/);
  assert.match(request.input, /मानवाचे ज्ञान, कौशल्ये, क्षमता आणि विकास/);
  assert.match(request.input, /Ask for the person's consent/);
  assert.match(request.input, /Understand the user's intended outcome/);
  assert.match(request.input, /Choose the response shape that best serves the request/);
  assert.match(request.input, /Do not create a file merely because a file format exists/);
  assert.match(request.input, /Adapt technical depth to explicit expertise cues/);
  assert.match(request.input, /Never guess the user's age, education, identity/);
  assert.match(request.input, /Ask a concise clarification question only when/);
  assert.match(request.input, /never present advice as completed execution/);
  assert.match(request.input, /assistant: Hello/);
  assert.match(request.input, /user: नमस्कार/);
  assert.equal(result.provider, "Anthropic Claude");
  assert.equal(result.providerId, "anthropic");
  assert.equal(result.model, "claude-haiku-5-5");
  assert.equal(result.reply, "नमस्कार! मी तुमचा Main AI आहे.");
  assert.equal(result.interactionId, "msg-1");
});

test("supports output token budget and selected thinking effort", async () => {
  let request;
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "test-key" },
    generateInteraction: async (args) => { request = args; return { text: "Done" }; },
  });
  await service.generate({ message: "Do this", maxOutputTokens: 180, thinkingLevel: "high" });
  assert.equal(request.maxOutputTokens, 180);
  assert.equal(request.thinkingLevel, "high");
});

test("runs prompt optimization before Claude task-model execution", async () => {
  const order = [];
  let providerRequest;
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "test-key" },
    promptOptimizerService: {
      optimize: async (input) => {
        order.push("prompt-optimizer");
        assert.equal(input.task, "A long task that needs optimization");
        assert.equal(input.useAI, false);
        assert.equal(input.compactOnly, true);
        return { prompt: "Compact task", optimization: { mode: "local-fallback" }, metrics: { sourceEstimatedInputTokens: 20, estimatedInputTokens: 3 } };
      },
    },
    generateInteraction: async (args) => { order.push("task-model"); providerRequest = args; return { text: "Completed" }; },
  });
  const result = await service.generate({ message: "A long task that needs optimization" });
  assert.deepEqual(order, ["prompt-optimizer", "task-model"]);
  assert.match(providerRequest.input, /user: Compact task/);
  assert.equal(result.promptOptimization.optimizedEstimatedInputTokens, 3);
});

test("uses AI prompt optimization for long tasks before task-model execution", async () => {
  const order = [];
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "test-key" },
    promptOptimizerService: {
      optimize: async (input) => {
        order.push("optimizer");
        assert.equal(input.useAI, true);
        assert.equal(input.compactOnly, false);
        return { prompt: "Shortened long task", optimization: { mode: "ai", provider: "Google Gemini", model: "gemini-3.8-flash", usage: { totalTokens: 30 } }, metrics: {} };
      },
    },
    generateInteraction: async ({ input }) => { order.push("task"); assert.match(input, /Shortened long task/); return { text: "Done" }; },
  });
  const result = await service.generate({ message: "x".repeat(1500) });
  assert.deepEqual(order, ["optimizer", "task"]);
  assert.equal(result.promptOptimization.mode, "ai");
  assert.equal(result.promptOptimization.usage.totalTokens, 30);
});

test("rejects missing Anthropic API key and invalid message", async () => {
  const noKey = createMainAIService({ env: {} });
  await assert.rejects(noKey.generate({ message: "Hello" }), (error) => error.code === "AI_PROVIDER_NOT_CONFIGURED" && error.statusCode === 503);
  const configured = createMainAIService({ env: { ANTHROPIC_API_KEY: "test-key" } });
  await assert.rejects(configured.generate({ message: " " }), (error) => error.code === "AI_MESSAGE_REQUIRED" && error.statusCode === 400);
});

test("normalizes Anthropic quota, access, model and outage errors", async (t) => {
  for (const [status, expectedCode] of [[401,"AI_PROVIDER_ACCESS_DENIED"],[404,"AI_MODEL_UNAVAILABLE"],[429,"AI_PROVIDER_RATE_LIMITED"],[503,"AI_PROVIDER_UNAVAILABLE"]]) {
    await t.test(`HTTP ${status}`, async () => {
      const service = createMainAIService({
        env: { ANTHROPIC_API_KEY: "test-key" },
        generateInteraction: async () => { throw Object.assign(new Error("provider failure"), { status }); },
      });
      await assert.rejects(service.generate({ message: "Hello" }), (error) => error.code === expectedCode);
    });
  }
});

test("aborts timed-out Claude requests and reports a stable timeout code", async () => {
  let receivedSignal;
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "test-key" },
    timeoutMs: 10,
    generateInteraction: ({ signal }) => { receivedSignal = signal; return new Promise(() => {}); },
  });
  await assert.rejects(service.generate({ message: "Hello" }), (error) => error.code === "AI_PROVIDER_TIMEOUT" && error.statusCode === 504);
  assert.equal(receivedSignal.aborted, true);
});


test("uses the real Anthropic adapter for Main AI generation and extracts response usage", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url: String(url), options, body: JSON.parse(options.body) };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        id: "msg-live-adapter-test",
        content: [{ type: "thinking", thinking: "internal" }, { type: "text", text: "ANTHROPIC_MAIN_AI_OK" }],
        usage: { input_tokens: 23, output_tokens: 7 },
      }),
    };
  };
  try {
    const service = createMainAIService({ env: { ANTHROPIC_API_KEY: "test-adapter-key" } });
    const result = await service.generate({ message: "Test main AI", responseLanguage: "en", maxOutputTokens: 128, thinkingLevel: "low" });
    assert.equal(captured.url, "https://api.anthropic.com/v1/messages");
    assert.equal(captured.options.headers["x-api-key"], "test-adapter-key");
    assert.equal(captured.body.model, "claude-haiku-5-5");
    assert.equal(captured.body.max_tokens, 128);
    assert.deepEqual(captured.body.thinking, { type: "adaptive" });
    assert.deepEqual(captured.body.output_config, { effort: "low" });
    assert.equal(captured.body.messages.at(-1).content, "Test main AI");
    assert.equal(result.reply, "ANTHROPIC_MAIN_AI_OK");
    assert.equal(result.interactionId, "msg-live-adapter-test");
    assert.deepEqual(result.usage, { inputTokens: 23, outputTokens: 7 });
  } finally {
    globalThis.fetch = originalFetch;
  }
});



test("continues an Anthropic response only when stop_reason is max_tokens and aggregates usage", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  let call = 0;
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    if (String(url).endsWith("/messages/count_tokens")) {
      return { ok: true, status: 200, json: async () => ({ input_tokens: 10 }) };
    }
    requests.push(body);
    call += 1;
    const payload = call === 1
      ? { id: "msg-part-1", stop_reason: "max_tokens", content: [{ type: "text", text: "Part one" }], usage: { input_tokens: 10, output_tokens: 16000 } }
      : { id: "msg-part-2", stop_reason: "end_turn", content: [{ type: "text", text: "Part two" }], usage: { input_tokens: 20, output_tokens: 20 } };
    return { ok: true, status: 200, json: async () => payload };
  };
  try {
    const service = createMainAIService({ env: { ANTHROPIC_API_KEY: "test-key" } });
    const result = await service.generate({ message: "Prepare a detailed answer", maxOutputTokens: 32000 });
    assert.equal(requests.length, 2);
    assert.equal(requests[0].max_tokens, 16000);
    assert.equal(requests[1].max_tokens, 16000);
    assert.ok(requests[1].messages.some((item) => item.role === "assistant" && item.content[0]?.text === "Part one"));
    assert.match(requests[1].messages.at(-1).content, /Continue exactly where/);
    assert.equal(result.reply, "Part one\nPart two");
    assert.deepEqual(result.usage, { inputTokens: 30, outputTokens: 16020 });
    assert.equal(result.completion.status, "complete");
    assert.equal(result.completion.continuationCount, 1);
    assert.equal(result.completion.totalOutputTokens, 16020);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("rejects requests whose counted input and output exceed the model context window", async () => {
  const originalFetch = globalThis.fetch;
  let generationCalled = false;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/messages/count_tokens")) {
      return { ok: true, status: 200, json: async () => ({ input_tokens: 999999 }) };
    }
    generationCalled = true;
    return { ok: true, status: 200, json: async () => ({ content: [{ type: "text", text: "should not run" }] }) };
  };
  try {
    const service = createMainAIService({ env: { ANTHROPIC_API_KEY: "test-key" } });
    await assert.rejects(service.generate({ message: "A context-heavy request" }), {
      code: "AI_CONTEXT_WINDOW_EXCEEDED",
      statusCode: 413,
    });
    assert.equal(generationCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Main AI status reports managed database credential source without exposing the credential", async () => {
  const credentialResolver = {
    resolve: async (slug, fallbacks) => {
      assert.equal(slug, "anthropic");
      assert.deepEqual(fallbacks, ["ANTHROPIC_API_KEY"]);
      return { value: "managed-secret-value", source: "database" };
    },
  };
  const status = await createMainAIService({ env: {}, credentialResolver }).getStatus();
  assert.equal(status.configured, true);
  assert.equal(status.credentialSource, "database");
  assert.equal(JSON.stringify(status).includes("managed-secret-value"), false);
});

test("Main AI generation prefers managed credentials over environment fallback", async () => {
  let captured;
  const credentialResolver = {
    resolve: async () => ({ value: "managed-key", source: "database" }),
  };
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "environment-key" },
    credentialResolver,
    generateInteraction: async (args) => { captured = args; return { text: "Managed credential used" }; },
  });
  const result = await service.generate({ message: "Hello" });
  assert.equal(captured.apiKey, "managed-key");
  assert.equal(result.reply, "Managed credential used");
});

test("Main AI uses environment credential when managed provider has no saved key", async () => {
  let captured;
  const credentialResolver = {
    resolve: async (_slug, names) => ({ value: "environment-fallback", source: names[0] }),
  };
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "environment-fallback" },
    credentialResolver,
    generateInteraction: async (args) => { captured = args; return { text: "Fallback used" }; },
  });
  await service.generate({ message: "Hello" });
  assert.equal(captured.apiKey, "environment-fallback");
});

test("Main AI fails safely when managed credential decryption fails", async () => {
  const credentialResolver = {
    resolve: async () => { throw new Error("ciphertext details must not leak"); },
  };
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "environment-key" },
    credentialResolver,
    generateInteraction: async () => ({ text: "should not run" }),
  });
  await assert.rejects(service.generate({ message: "Hello" }), (error) =>
    error.code === "AI_CREDENTIAL_DECRYPTION_FAILED" &&
    error.statusCode === 503 &&
    !error.message.includes("ciphertext details"));
});


test("Main AI forwards auto routing without requiring the Main AI credential locally", async () => {
  let routedRequest;
  const orchestrator = {
    execute: async (input) => {
      routedRequest = input;
      return {
        provider: "DeepSeek",
        providerId: "deepseek",
        model: "deepseek-chat",
        reply: "Routed response",
        routing: { mode: input.mode, selectedProvider: "deepseek", fallbackUsed: true },
      };
    },
  };
  const service = createMainAIService({
    env: {},
    credentialResolver: { resolve: async () => { throw new Error("No Anthropic key"); } },
    orchestrator,
  });
  const result = await service.generate({ message: "Debug this JavaScript code", mode: "auto" });
  assert.equal(routedRequest.mode, "auto");
  assert.equal(routedRequest.messages.at(-1).content, "Debug this JavaScript code");
  assert.equal(result.providerId, "deepseek");
  assert.equal(result.routing.fallbackUsed, true);
});


test("Main AI forwards all-provider mode and preserves orchestration metadata", async () => {
  let routedRequest;
  const orchestrator = {
    execute: async (input) => {
      routedRequest = input;
      return {
        provider: "Multi-provider consensus",
        providerId: "all",
        model: "model-a, model-b",
        reply: "Combined response",
        routing: { mode: input.mode, providersUsed: [{ providerId: "openai", modelKey: "gpt-4.1-mini" }] },
      };
    },
  };
  const service = createMainAIService({ env: {}, orchestrator });
  const result = await service.generate({
    message: "Compare two approaches",
    mode: "all",
    maxOutputTokens: 700,
    thinkingLevel: "high",
  });
  assert.equal(routedRequest.mode, "all");
  assert.equal(routedRequest.maxOutputTokens, 700);
  assert.equal(routedRequest.thinkingLevel, "high");
  assert.equal(result.providerId, "all");
  assert.equal(result.routing.mode, "all");
  assert.equal(result.routing.providersUsed[0].providerId, "openai");
});


test("routes audio transcription through the injected Groq utility without changing Main AI", async () => {
  let transcriptionRequest;
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "main-ai-key" },
    audioTranscriptionUtility: {
      transcribe: async (input) => {
        transcriptionRequest = input;
        return { transcript: "मराठी transcript", provider: "Groq", model: "whisper-large-v3" };
      },
    },
    generateInteraction: async () => ({ text: "Claude response" }),
  });
  const result = await service.transcribeAudio({
    data: "YXVkaW8=",
    mimeType: "audio/webm",
    fileName: "recording.webm",
    responseLanguage: "mr",
  });
  assert.deepEqual(transcriptionRequest, {
    data: "YXVkaW8=", mimeType: "audio/webm", fileName: "recording.webm", responseLanguage: "mr",
  });
  assert.deepEqual(result, { transcript: "मराठी transcript", provider: "Groq", model: "whisper-large-v3" });
  assert.equal((await service.getStatus()).model, "claude-haiku-5-5");
});

test("does not silently fall back when Groq transcription is not configured", async () => {
  const service = createMainAIService({ env: { ANTHROPIC_API_KEY: "main-ai-key" } });
  await assert.rejects(
    () => service.transcribeAudio({ data: "YXVkaW8=", mimeType: "audio/wav" }),
    (error) => error.code === "AI_AUDIO_PROVIDER_NOT_CONFIGURED" && error.statusCode === 503,
  );
});


test("exposes Groq audio translation without changing the Claude Main AI identity", async () => {
  let received;
  const service = createMainAIService({
    env: { ANTHROPIC_API_KEY: "test-key" },
    audioTranscriptionUtility: {
      transcribe: async () => ({ transcript: "नमस्कार", provider: "Groq", model: "whisper-large-v3" }),
      translate: async (input) => { received = input; return { transcript: "Hello", translatedLanguage: "en", provider: "Groq", model: "whisper-large-v3" }; },
    },
  });
  const result = await service.translateAudio({ data: "YXVkaW8=", mimeType: "audio/wav", fileName: "voice.wav" });
  assert.deepEqual(received, { data: "YXVkaW8=", mimeType: "audio/wav", fileName: "voice.wav" });
  assert.equal(result.transcript, "Hello");
  assert.equal(result.translatedLanguage, "en");
  assert.equal((await service.getStatus()).model, "claude-haiku-5-5");
});

test("reports a clear error when Groq audio translation utility is unavailable", async () => {
  const service = createMainAIService({ env: { ANTHROPIC_API_KEY: "test-key" } });
  await assert.rejects(service.translateAudio({ data: "YXVkaW8=", mimeType: "audio/wav" }), {
    code: "AI_AUDIO_TRANSLATION_NOT_CONFIGURED",
    statusCode: 503,
  });
});


test("exposes Gemini Live conversation and transcription utilities without replacing Claude Main AI", async () => {
  const calls = [];
  const liveAudioUtility = {
    connectConversation: async (options) => { calls.push(["conversation", options]); return { mode: "conversation" }; },
    connectTranscription: async (options) => { calls.push(["transcription", options]); return { mode: "transcription" }; },
  };
  const service = createMainAIService({ env: { ANTHROPIC_API_KEY: "test-key" }, liveAudioUtility });
  const conversationOptions = { callbacks: { onmessage() {} } };
  const conversation = await service.connectLiveAudioConversation(conversationOptions);
  const transcription = await service.connectLiveAudioTranscription({ config: { responseModalities: ["TEXT"] } });
  assert.equal(conversation.mode, "conversation");
  assert.equal(transcription.mode, "transcription");
  assert.equal(calls[0][0], "conversation");
  assert.equal(calls[0][1], conversationOptions);
  assert.deepEqual(calls[1], ["transcription", { config: { responseModalities: ["TEXT"] } }]);
  assert.equal((await service.getStatus()).model, "claude-haiku-5-5");
});

test("reports clear errors when Gemini Live utilities are not injected", async () => {
  const service = createMainAIService({ env: { ANTHROPIC_API_KEY: "test-key" } });
  await assert.rejects(service.connectLiveAudioConversation(), { code: "AI_LIVE_AUDIO_NOT_CONFIGURED", statusCode: 503 });
  await assert.rejects(service.connectLiveAudioTranscription(), { code: "AI_LIVE_TRANSCRIPTION_NOT_CONFIGURED", statusCode: 503 });
});
