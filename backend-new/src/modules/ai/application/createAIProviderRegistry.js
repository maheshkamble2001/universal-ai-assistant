import { estimateProviderUsageCost } from "../../provider-management/application/estimateProviderUsageCost.js";

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

function registryError(message, code = "AI_PROVIDER_REGISTRY_INVALID") {
  return Object.assign(new Error(message), { code });
}

function sanitizeProviderErrorMessage(value) {
  return String(value ?? "Provider connection test failed.")
    .replace(/(authorization\s*[:=]\s*)Bearer\s+[^\s,;]+/gi, "$1[REDACTED]")
    .replace(/(api[_ -]?key|authorization|bearer|access[_ -]?token|refresh[_ -]?token)(\s*[:=]\s*)([^\s,;]+)/gi, "$1$2[REDACTED]")
    .replace(/Bearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .slice(0, 300);
}

function normalizeProvider(provider) {
  if (!provider || typeof provider !== "object") {
    throw new TypeError("Each AI provider registration must be an object.");
  }
  const id = String(provider.id ?? "").trim().toLowerCase();
  const name = String(provider.name ?? "").trim();
  if (!ID_PATTERN.test(id) || !name) {
    throw new TypeError("Each AI provider requires a valid id and non-empty name.");
  }
  if (!provider.modelRegistry || typeof provider.modelRegistry.list !== "function") {
    throw new TypeError(`Provider '${id}' must expose modelRegistry.list().`);
  }
  if (provider.getCredentials !== undefined && typeof provider.getCredentials !== "function") {
    throw new TypeError(`Provider '${id}' getCredentials must be a function.`);
  }
  if (provider.resolveCredentials !== undefined && typeof provider.resolveCredentials !== "function") {
    throw new TypeError(`Provider '${id}' resolveCredentials must be a function.`);
  }

  return Object.freeze({
    id,
    name,
    category: String(provider.category ?? "cloud").trim().toLowerCase(),
    websiteUrl: provider.websiteUrl ? String(provider.websiteUrl) : null,
    documentationUrl: provider.documentationUrl ? String(provider.documentationUrl) : null,
    modelRegistry: provider.modelRegistry,
    getCredentials: provider.getCredentials ?? (() => ({ configured: false, credentialSource: null })),
    resolveCredentials: provider.resolveCredentials ?? null,
  });
}

function normalizeModel(providerId, providerConfigured, model) {
  const key = String(model?.key ?? "").trim();
  const name = String(model?.name ?? key).trim();
  const capability = String(model?.capability ?? "").trim().toLowerCase();
  if (!key || !name || !capability) {
    throw registryError(`Provider '${providerId}' returned a model without key, name, or capability.`);
  }
  const modality = Array.isArray(model.modality)
    ? [...new Set(model.modality.map((value) => String(value).trim().toLowerCase()).filter(Boolean))]
    : [];

  return Object.freeze({
    providerId,
    key,
    name,
    modelId: model.modelId ?? model.apiModelId ?? null,
    capability,
    modality: Object.freeze(modality),
    tier: model.tier ?? null,
    maxOutputTokens: model.maxOutputTokens ?? null,
    contextWindow: model.contextWindow ?? null,
    pricing: model.pricing ? Object.freeze({ ...model.pricing }) : null,
    status: model.status ?? "CATALOGUED",
    configured: providerConfigured,
    // A configured credential is not proof that a model connection was tested.
    connectionVerified: null,
    note: model.note ?? null,
    taskUtilities: Object.freeze((Array.isArray(model.taskUtilities) ? model.taskUtilities : []).map((utility) => Object.freeze({ id: utility.id, name: utility.name, instruction: utility.instruction, taskLevel: utility.taskLevel, category: utility.category }))),
  });
}

/**
 * Aggregates independently implemented provider setup registries.
 * It only exposes safe metadata; credentials and SDK clients never leave adapters.
 */
export function createAIProviderRegistry({ providers = [] } = {}) {
  if (!Array.isArray(providers)) throw new TypeError("providers must be an array.");

  const normalized = providers.map(normalizeProvider);
  const providerMap = new Map(normalized.map((provider) => [provider.id, provider]));
  if (providerMap.size !== normalized.length) {
    throw registryError("Duplicate AI provider IDs are not allowed.", "AI_PROVIDER_DUPLICATE");
  }

  function readProvider(provider) {
    const credentials = provider.getCredentials() ?? {};
    return Object.freeze({
      id: provider.id,
      name: provider.name,
      category: provider.category,
      websiteUrl: provider.websiteUrl,
      documentationUrl: provider.documentationUrl,
      configured: credentials.configured === true,
      credentialSource: credentials.credentialSource ?? null,
      status: credentials.configured === true ? "CONFIGURED" : "NOT_CONFIGURED",
    });
  }

  function readModels(provider) {
    const providerStatus = readProvider(provider);
    const models = provider.modelRegistry.list();
    if (!Array.isArray(models)) {
      throw registryError(`Provider '${provider.id}' modelRegistry.list() must return an array.`);
    }
    return models.map((model) => normalizeModel(provider.id, providerStatus.configured, model));
  }

  return Object.freeze({
    listProviders() {
      return normalized.map(readProvider);
    },

    async listProvidersWithCredentialStatus() {
      return Promise.all(normalized.map(async (provider) => {
        let credentials;
        try {
          credentials = provider.resolveCredentials
            ? await provider.resolveCredentials()
            : provider.getCredentials();
        } catch {
          credentials = { configured: false, credentialSource: null };
        }
        return Object.freeze({
          id: provider.id,
          name: provider.name,
          category: provider.category,
          websiteUrl: provider.websiteUrl,
          documentationUrl: provider.documentationUrl,
          configured: credentials?.configured === true,
          credentialSource: credentials?.credentialSource ?? credentials?.source ?? null,
          status: credentials?.configured === true ? "CONFIGURED" : "NOT_CONFIGURED",
        });
      }));
    },

    async listModelsWithCredentialStatus({ providerId, capability, modality, configuredOnly = false } = {}) {
      const providerStatuses = await this.listProvidersWithCredentialStatus();
      const configuredById = new Map(providerStatuses.map((provider) => [provider.id, provider.configured]));
      const providersToRead = providerId
        ? normalized.filter((provider) => provider.id === String(providerId).trim().toLowerCase())
        : normalized;
      const requiredCapability = capability ? String(capability).trim().toLowerCase() : null;
      const requiredModality = modality ? String(modality).trim().toLowerCase() : null;
      return providersToRead.flatMap((provider) => readModels(provider).map((model) => Object.freeze({
        ...model,
        configured: configuredById.get(provider.id) === true,
      }))).filter((model) => {
        if (requiredCapability && model.capability !== requiredCapability) return false;
        if (requiredModality && !model.modality.includes(requiredModality)) return false;
        if (configuredOnly && !model.configured) return false;
        return true;
      });
    },

    listModels({ providerId, capability, modality, configuredOnly = false } = {}) {
      const providersToRead = providerId
        ? [providerMap.get(String(providerId).trim().toLowerCase())].filter(Boolean)
        : normalized;
      const requiredCapability = capability ? String(capability).trim().toLowerCase() : null;
      const requiredModality = modality ? String(modality).trim().toLowerCase() : null;

      return providersToRead.flatMap(readModels).filter((model) => {
        if (requiredCapability && model.capability !== requiredCapability) return false;
        if (requiredModality && !model.modality.includes(requiredModality)) return false;
        if (configuredOnly && !model.configured) return false;
        return true;
      });
    },

    async testModel(providerId, modelKey) {
      const id = String(providerId ?? "").trim().toLowerCase();
      const key = String(modelKey ?? "").trim();
      const provider = providerMap.get(id);
      if (!provider || !key) return null;
      let setup;
      try {
        setup = provider.modelRegistry.get(key);
      } catch (error) {
        return Object.freeze({
          success: false,
          providerId: id,
          modelKey: key,
          code: String(error?.code || "PROVIDER_SETUP_FAILED").slice(0, 100),
          statusCode: Number(error?.status ?? error?.statusCode) || null,
          latencyMs: 0,
          testedAt: new Date().toISOString(),
          message: sanitizeProviderErrorMessage(error?.message ?? "Provider setup could not be initialized."),
        });
      }
      if (!setup) return null;
      if (typeof setup.testConnection !== "function") {
        return Object.freeze({
          success: false,
          providerId: id,
          modelKey: key,
          code: "AI_PROVIDER_TEST_UNSUPPORTED",
          message: "This provider model does not expose a connection test.",
        });
      }

      const startedAt = Date.now();
      try {
        const result = await setup.testConnection();
        return Object.freeze({
          success: true,
          providerId: id,
          modelKey: key,
          modelId: setup.modelId ?? setup.apiModelId ?? result?.model ?? null,
          latencyMs: Math.max(0, Date.now() - startedAt),
          testedAt: new Date().toISOString(),
          details: result && typeof result === "object"
            ? Object.fromEntries(Object.entries(result).filter(([name, value]) =>
                !/key|secret|token|credential|authorization|headers|client/i.test(name)
                && (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null)))
            : null,
        });
      } catch (error) {
        const statusCode = Number(error?.status ?? error?.statusCode) || null;
        const code = statusCode === 429 ? "RATE_LIMITED"
          : statusCode === 401 || statusCode === 403 ? "ACCESS_DENIED"
            : statusCode && statusCode >= 500 ? "PROVIDER_UNAVAILABLE"
              : error?.code || (error?.name === "TimeoutError" ? "TIMEOUT" : "CONNECTION_TEST_FAILED");
        return Object.freeze({
          success: false,
          providerId: id,
          modelKey: key,
          code: String(code).slice(0, 100),
          statusCode,
          latencyMs: Math.max(0, Date.now() - startedAt),
          testedAt: new Date().toISOString(),
          message: sanitizeProviderErrorMessage(error?.message ?? "Provider connection test failed."),
        });
      }
    },

    async executeModel(providerId, modelKey, input = {}) {
      const id = String(providerId ?? "").trim().toLowerCase();
      const key = String(modelKey ?? "").trim();
      const provider = providerMap.get(id);
      if (!provider || !key) throw registryError("The requested AI provider/model is not registered.", "AI_MODEL_NOT_FOUND");
      const setup = provider.modelRegistry.get(key);
      if (!setup) throw registryError("The requested AI provider/model is not registered.", "AI_MODEL_NOT_FOUND");
      const model = readModels(provider).find((entry) => entry.key === key);
      if (!model || !["chat-completion", "chat", "reasoning", "generation", "coding", "code-generation", "analysis"].includes(model.capability)) {
        throw registryError("The selected model does not support text generation.", "AI_MODEL_CAPABILITY_UNSUPPORTED");
      }
      const messages = Array.isArray(input.messages) ? input.messages : [];
      if (!messages.length) throw registryError("At least one conversation message is required.", "AI_MESSAGES_REQUIRED");
      const maxTokens = Number.isInteger(input.maxOutputTokens) ? input.maxOutputTokens : 2048;
      if (maxTokens < 64 || (Number.isInteger(model.maxOutputTokens) && maxTokens > model.maxOutputTokens)) {
        throw registryError("The requested output token budget is outside the selected model limits.", "AI_INVALID_TOKEN_BUDGET");
      }
      const perCallMaxTokens = id === "anthropic" ? Math.min(maxTokens, 16000) : maxTokens;
      let preflightInputTokens = null;
      let inputTokenCountMode = "provider-usage-only";
      const modelContextWindow = model.contextWindow ?? null;
      if (id === "anthropic" && typeof setup.countTokens === "function") {
        try {
          const count = await setup.countTokens({
            messages,
            thinking: { type: "adaptive" },
            effort: input.thinkingLevel || "medium",
            signal: input.signal,
          });
          if (Number.isInteger(count?.input_tokens) && count.input_tokens >= 0) {
            preflightInputTokens = count.input_tokens;
            inputTokenCountMode = "provider-count";
          }
        } catch {
          inputTokenCountMode = "provider-count-unavailable";
        }
      }
      if (preflightInputTokens !== null && modelContextWindow && preflightInputTokens + maxTokens > modelContextWindow) {
        throw registryError("Input and output budgets exceed the selected model context window.", "AI_CONTEXT_WINDOW_EXCEEDED");
      }
      let response;
      if (typeof setup.generate === "function") {
        response = await setup.generate({
          messages,
          maxTokens: perCallMaxTokens,
          maxOutputTokens: perCallMaxTokens,
          thinking: id === "anthropic" ? { type: "adaptive" } : undefined,
          effort: input.thinkingLevel || "medium",
          signal: input.signal,
        });
      } else if (id === "google-gemini" && typeof setup.generateContent === "function") {
        const systemInstruction = messages.filter((item) => item.role === "system").map((item) => item.content).join("\n");
        const contents = messages.filter((item) => item.role !== "system").map((item) => ({
          role: item.role === "assistant" ? "model" : "user",
          parts: [{ text: String(item.content ?? "") }],
        }));
        response = await setup.generateContent({
          contents,
          generationConfig: {
            maxOutputTokens: maxTokens,
            ...(systemInstruction ? { systemInstruction } : {}),
          },
        });
      } else if (typeof setup.generateContent === "function") {
        response = await setup.generateContent({ messages, max_completion_tokens: maxTokens, max_tokens: maxTokens });
      } else {
        throw registryError("The selected provider adapter does not expose text generation.", "AI_MODEL_EXECUTION_UNSUPPORTED");
      }

      const readReply = (value) => typeof value?.text === "string" ? value.text.trim()
        : typeof value?.output_text === "string" ? value.output_text.trim()
          : typeof value?.choices?.[0]?.message?.content === "string" ? value.choices[0].message.content.trim()
            : Array.isArray(value?.content) ? value.content.filter((block) => block?.type === "text").map((block) => block.text).join("\n").trim()
              : "";
      let reply = readReply(response);
      const readUsageSegment = (value) => {
        const source = value?.usage ?? value?.usageMetadata;
        if (!source) return null;
        const inputValue = source.input_tokens ?? source.prompt_tokens ?? source.promptTokenCount;
        const outputValue = source.output_tokens ?? source.completion_tokens ?? source.candidatesTokenCount;
        if (inputValue == null && outputValue == null) return null;
        return { inputTokens: Number(inputValue) || 0, outputTokens: Number(outputValue) || 0 };
      };
      let continuationCount = 0;
      let continuationErrorCode = null;
      const firstUsageSegment = readUsageSegment(response);
      let totalInputTokens = firstUsageSegment?.inputTokens ?? 0;
      let totalOutputTokens = firstUsageSegment?.outputTokens ?? 0;
      const usageSegments = firstUsageSegment ? [firstUsageSegment] : [];
      let usageSegmentsComplete = Boolean(firstUsageSegment);
      const continuationMessages = [...messages];
      while (id === "anthropic"
        && response?.stop_reason === "max_tokens"
        && continuationCount < 7
        && totalOutputTokens < maxTokens
        && Array.isArray(response?.content)
        && response.content.length) {
        continuationCount += 1;
        const previousResponse = response;
        continuationMessages.push(
          { role: "assistant", content: previousResponse.content },
          { role: "user", content: "Continue exactly where your previous response stopped. Do not repeat completed sections or introductory text. Finish the requested task and clearly complete any unfinished lists, code blocks, tables, or conclusions." },
        );
        try {
          response = await setup.generate({
            messages: continuationMessages,
            maxTokens: Math.min(maxTokens - totalOutputTokens, 16000),
            maxOutputTokens: Math.min(maxTokens - totalOutputTokens, 16000),
            thinking: { type: "adaptive" },
            effort: input.thinkingLevel || "medium",
            signal: input.signal,
          });
        } catch (error) {
          continuationErrorCode = String(error?.code || error?.status || "CONTINUATION_FAILED").slice(0, 80);
          break;
        }
        reply = [reply, readReply(response)].filter(Boolean).join("\n");
        const nextUsageSegment = readUsageSegment(response);
        if (nextUsageSegment) {
          usageSegments.push(nextUsageSegment);
          totalInputTokens += nextUsageSegment.inputTokens;
          totalOutputTokens += nextUsageSegment.outputTokens;
        } else {
          usageSegmentsComplete = false;
        }
      }
      if (!reply) throw registryError("The provider returned an empty text response.", "AI_EMPTY_RESPONSE");
      const sourceUsage = response?.usage ?? response?.usageMetadata ?? null;
      const estimatedCost = estimateProviderUsageCost({ usageSegments: usageSegmentsComplete ? usageSegments : null, usage: usageSegmentsComplete && usageSegments.length ? { inputTokens: totalInputTokens, outputTokens: totalOutputTokens } : null, pricing: model.pricing });
      return Object.freeze({
        providerId: id,
        provider: provider.name,
        modelKey: key,
        model: model.modelId,
        reply,
        ...(estimatedCost.available ? { estimatedCost } : {}),
        usage: sourceUsage || (id === "anthropic" && (totalInputTokens || totalOutputTokens)) ? Object.freeze({
          inputTokens: id === "anthropic" ? totalInputTokens : sourceUsage.input_tokens ?? sourceUsage.prompt_tokens ?? sourceUsage.promptTokenCount ?? null,
          outputTokens: id === "anthropic" ? totalOutputTokens : sourceUsage.output_tokens ?? sourceUsage.completion_tokens ?? sourceUsage.candidatesTokenCount ?? null,
          totalTokens: id === "anthropic" ? totalInputTokens + totalOutputTokens : sourceUsage.total_tokens ?? sourceUsage.totalTokenCount ?? null,
        }) : null,
        ...(id === "anthropic" ? { completion: Object.freeze({
          status: response?.stop_reason === "max_tokens" ? "truncated" : response?.stop_reason ? "complete" : "unknown",
          stopReason: response?.stop_reason ?? null,
          continuationCount,
          ...(continuationErrorCode ? { continuationErrorCode } : {}),
          preflightInputTokens,
          inputTokenCountMode,
          modelContextWindow,
          totalInputTokens,
          totalOutputTokens,
          outputTokenBudget: maxTokens,
          modelMaxOutputTokens: model.maxOutputTokens,
          totalOutputTokenBudget: maxTokens,
        }) } : {}),
      });
    },

    getModel(providerId, modelKey) {
      const id = String(providerId ?? "").trim().toLowerCase();
      const key = String(modelKey ?? "").trim();
      const provider = providerMap.get(id);
      if (!provider || !key) return null;
      return readModels(provider).find((model) => model.key === key) ?? null;
    },

    findProvidersForCapability(capability, { modality, configuredOnly = true } = {}) {
      const models = this.listModels({ capability, modality, configuredOnly });
      const eligibleIds = new Set(models.map((model) => model.providerId));
      return this.listProviders().filter((provider) => eligibleIds.has(provider.id));
    },
  });
}
