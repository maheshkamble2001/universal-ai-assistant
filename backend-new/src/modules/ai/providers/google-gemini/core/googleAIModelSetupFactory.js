import { createGoogleGeminiClient } from "../client/createGoogleGeminiClient.js";
import { GOOGLE_AI_MODEL_CATALOG, getGoogleAIModelByKey } from "../catalog/model-catalog.js";

const API_KEY_NAMES = ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_API_KEY"];
const LIVE_CAPABILITIES = new Set([
  "live", "live-reasoning", "live-translation", "transcription", "native-audio-dialog",
]);
const MUSIC_CAPABILITIES = new Set(["music-generation"]);
const CALLABLE_STATUSES = new Set([
  "ID_VERIFIED_ENDPOINT_TEST_REQUIRED",
  "ID_VERIFIED_ENDPOINT_ADAPTER_REQUIRED",
]);

function resolveApiKey(env) {
  return API_KEY_NAMES.map((name) => String(env[name] ?? "").trim()).find(Boolean) ?? null;
}

function capabilityError(capability, method) {
  const error = new Error(`Model capability '${capability}' does not support ${method}.`);
  error.code = "GOOGLE_AI_CAPABILITY_MISMATCH";
  return error;
}

function createClosedError() {
  const error = new Error("Provider session is already closed.");
  error.code = "GOOGLE_AI_LIVE_SESSION_CLOSED";
  return error;
}

export function resolveGoogleAIModelConfig(modelKey, { env = process.env } = {}) {
  const model = getGoogleAIModelByKey(modelKey);
  if (!model) {
    const error = new Error(`Unknown Google AI model key: ${modelKey}`);
    error.code = "GOOGLE_AI_MODEL_UNKNOWN";
    throw error;
  }
  const apiKey = resolveApiKey(env);
  const available = Boolean(model.apiModelId) && CALLABLE_STATUSES.has(model.status);
  return Object.freeze({
    providerId: "google-gemini",
    setupId: model.key,
    modelKey: model.key,
    modelName: model.name,
    apiModelId: model.apiModelId,
    capability: model.capability,
    apiSurface: model.apiSurface ?? null,
    configured: Boolean(apiKey),
    apiKeyConfigured: Boolean(apiKey),
    credentialSource: apiKey ? "environment" : null,
    available,
    status: model.status,
  });
}

export function createGoogleAIModelSetup(modelKey, {
  env = process.env,
  GeminiClient,
  credentialResolver = null,
  clientFactory = (apiKey) => createGoogleGeminiClient({ apiKey, GeminiClient }),
} = {}) {
  const config = resolveGoogleAIModelConfig(modelKey, { env });
  let client;
  let connectionVerified = false;

  async function getClient() {
    if (!config.available) {
      const error = new Error(config.status === "RESTRICTED_FOR_NEW_PROJECTS"
        ? `${config.modelName} is restricted for new Google AI Studio projects. Use the configured replacement model instead.`
        : `The API model ID/endpoint for ${config.modelName} is not verified for Google AI Studio; calls are blocked.`);
      error.code = "GOOGLE_AI_MODEL_NOT_CALLABLE";
      throw error;
    }
    const credentials = credentialResolver
      ? await credentialResolver.resolve("google-gemini", API_KEY_NAMES)
      : { value: resolveApiKey(env) };
    if (!credentials.value) {
      const error = new Error("Google Gemini API key is not configured.");
      error.code = "GEMINI_API_KEY_MISSING";
      throw error;
    }
    client ??= clientFactory(credentials.value);
    return client;
  }

  function assertCapability(allowed, method) {
    if (!allowed.includes(config.capability)) throw capabilityError(config.capability, method);
  }

  async function generateContent({ contents, generationConfig, model: overrideModel } = {}) {
    assertCapability(["generation", "robotics"], "generateContent");
    if (contents === undefined || contents === null || contents === "") throw new TypeError("contents must not be empty.");
    return (await getClient()).models.generateContent({
      model: overrideModel || config.apiModelId,
      contents,
      ...(generationConfig ? { config: generationConfig } : {}),
    });
  }

  async function generateSpeech({ text, voiceName = "Kore", model: overrideModel } = {}) {
    assertCapability(["text-to-speech"], "generateSpeech");
    if (typeof text !== "string" || !text.trim()) throw new TypeError("text must be a non-empty string.");
    return (await getClient()).models.generateContent({
      model: overrideModel || config.apiModelId,
      contents: [{ role: "user", parts: [{ text: `Generate speech audio only. Read aloud exactly: ${text}` }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
      },
    });
  }

  async function embedContent({ contents, taskType, outputDimensionality } = {}) {
    assertCapability(["embeddings"], "embedContent");
    if (contents === undefined || contents === null || contents === "") throw new TypeError("contents must not be empty.");
    const embedConfig = {};
    if (taskType) embedConfig.taskType = taskType;
    if (outputDimensionality) embedConfig.outputDimensionality = outputDimensionality;
    return (await getClient()).models.embedContent({
      model: config.apiModelId,
      contents,
      ...(Object.keys(embedConfig).length ? { config: embedConfig } : {}),
    });
  }

  function wrapLiveSession(session) {
    if (!session || typeof session.close !== "function") throw new TypeError("Google Live API returned an invalid session.");
    let closed = false;
    const ensureOpen = () => { if (closed) throw createClosedError(); };
    return Object.freeze({
      sendRealtimeInput(input) {
        ensureOpen();
        if (typeof session.sendRealtimeInput !== "function") throw new Error("Live session does not support realtime input.");
        return session.sendRealtimeInput(input);
      },
      sendClientContent(input) {
        ensureOpen();
        if (typeof session.sendClientContent !== "function") throw new Error("Live session does not support client content.");
        return session.sendClientContent(input);
      },
      sendToolResponse(input) {
        ensureOpen();
        if (typeof session.sendToolResponse !== "function") throw new Error("Live session does not support tool responses.");
        return session.sendToolResponse(input);
      },
      async close() {
        if (closed) return;
        closed = true;
        await session.close();
      },
      get closed() { return closed; },
    });
  }

  async function connectLive({ callbacks = {}, config: liveConfig = {} } = {}) {
    assertCapability([...LIVE_CAPABILITIES], "connectLive");
    const live = (await getClient()).live;
    if (typeof live?.connect !== "function") {
      const error = new Error("Installed @google/genai SDK does not expose live.connect().");
      error.code = "GOOGLE_AI_LIVE_SDK_UNSUPPORTED";
      throw error;
    }
    const session = await live.connect({
      model: config.apiModelId,
      config: liveConfig,
      callbacks: {
        onopen: (...args) => callbacks.onopen?.(...args),
        onmessage: (...args) => callbacks.onmessage?.(...args),
        onerror: (...args) => callbacks.onerror?.(...args),
        onclose: (...args) => callbacks.onclose?.(...args),
      },
    });
    return wrapLiveSession(session);
  }

  async function connectMusic({ callbacks = {} } = {}) {
    assertCapability([...MUSIC_CAPABILITIES], "connectMusic");
    const music = (await getClient()).live?.music;
    if (typeof music?.connect !== "function") {
      const error = new Error("Installed @google/genai SDK does not expose live.music.connect().");
      error.code = "GOOGLE_AI_MUSIC_SDK_UNSUPPORTED";
      throw error;
    }
    const session = await music.connect({
      model: config.apiModelId,
      callbacks: {
        onopen: (...args) => callbacks.onopen?.(...args),
        onmessage: (...args) => callbacks.onmessage?.(...args),
        onerror: (...args) => callbacks.onerror?.(...args),
        onclose: (...args) => callbacks.onclose?.(...args),
      },
    });
    if (!session) throw new TypeError("Lyria Realtime returned an invalid session.");
    let closed = false;
    const ensureOpen = () => { if (closed) throw createClosedError(); };
    const invoke = (method, value) => {
      ensureOpen();
      if (typeof session[method] !== "function") throw new Error(`Lyria Realtime session does not support ${method}().`);
      return value === undefined ? session[method]() : session[method](value);
    };
    return Object.freeze({
      setWeightedPrompts(value) { return invoke("setWeightedPrompts", value); },
      setMusicGenerationConfig(value) { return invoke("setMusicGenerationConfig", value); },
      play() { return invoke("play"); },
      pause() { return invoke("pause"); },
      stop() { return invoke("stop"); },
      resetContext() { return invoke("resetContext"); },
      async close() {
        if (closed) return;
        closed = true;
        if (typeof session.close === "function") await session.close();
        else if (typeof session.stop === "function") await session.stop();
      },
      get closed() { return closed; },
    });
  }

  function markConnectionVerified(details) {
    connectionVerified = true;
    return Object.freeze({ connected: true, providerId: config.providerId, modelKey: config.modelKey, apiModelId: config.apiModelId, ...details });
  }

  async function testConnection() {
    if (!config.available) {
      const error = new Error("This model is not enabled for calls until its Google AI Studio API ID and endpoint are verified.");
      error.code = "GOOGLE_AI_MODEL_NOT_CALLABLE";
      throw error;
    }
    await getClient();
    if (["generation", "robotics"].includes(config.capability)) {
      const response = await generateContent({ contents: "Reply with exactly GOOGLE_AI_SETUP_OK.", generationConfig: { maxOutputTokens: 24 } });
      const responseReceived = Boolean(response?.text || response?.candidates?.length);
      if (!responseReceived) throw new Error("Google AI generation test returned no response content.");
      return markConnectionVerified({ responseReceived });
    }
    if (config.capability === "embeddings") {
      const response = await embedContent({ contents: "GOOGLE_AI_SETUP_OK" });
      const responseReceived = Boolean(response?.embeddings?.length || response?.embedding?.values?.length);
      if (!responseReceived) throw new Error("Google AI embedding test returned no vector.");
      return markConnectionVerified({ responseReceived });
    }
    if (config.capability === "text-to-speech") {
      const response = await generateSpeech({ text: "Google AI setup test." });
      const audioReceived = (response?.candidates ?? [])
        .flatMap((candidate) => candidate?.content?.parts ?? [])
        .some((part) => part?.inlineData?.data && String(part.inlineData.mimeType ?? "").startsWith("audio/"));
      if (!audioReceived) throw new Error("Google AI TTS test returned no audio payload.");
      return markConnectionVerified({ responseReceived: true, audioReceived: true });
    }
    if (LIVE_CAPABILITIES.has(config.capability)) {
      const session = await connectLive();
      await session.close();
      return markConnectionVerified({ responseReceived: true, note: "Live session handshake succeeded; media streaming still requires a client." });
    }
    if (MUSIC_CAPABILITIES.has(config.capability)) {
      const session = await connectMusic();
      await session.close();
      return markConnectionVerified({ responseReceived: true, note: "Lyria session handshake succeeded; audio streaming still requires a client." });
    }
    const error = new Error(`No connection test is implemented for capability '${config.capability}'.`);
    error.code = "GOOGLE_AI_CAPABILITY_UNSUPPORTED";
    throw error;
  }

  return Object.freeze({
    getStatus() {
      return Object.freeze({
        ...config,
        ready: Boolean(config.available && config.apiKeyConfigured && connectionVerified),
        connectionVerified,
        readinessNote: connectionVerified
          ? "Connection test succeeded for this setup instance."
          : "Run testConnection() with the configured API key before treating this model as runtime-ready.",
      });
    },
    generateContent,
    generateSpeech,
    embedContent,
    connectLive,
    connectMusic,
    testConnection,
  });
}

export function createGoogleAIModelSetupRegistry(options = {}) {
  return Object.freeze(GOOGLE_AI_MODEL_CATALOG.map((model) => Object.freeze({
    key: model.key,
    create: () => createGoogleAIModelSetup(model.key, options),
  })));
}
