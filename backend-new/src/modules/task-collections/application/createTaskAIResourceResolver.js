function resolverError(message, code, statusCode = 503) {
  return Object.assign(new Error(message), { code, statusCode });
}

function safeFailure(error) {
  return Object.freeze({
    code: String(error?.code || "AI_PROVIDER_FAILED").slice(0, 100),
    statusCode: Number(error?.statusCode ?? error?.status) || null,
    message: String(error?.message || "Assigned AI resource failed.")
      .replace(/(api[_ -]?key|authorization|bearer|token|secret)(\s*[:=]\s*)(?:Bearer\s+)?[^\s,;]+/gi, "$1$2[REDACTED]")
      .slice(0, 240),
  });
}

/**
 * Executes a task with its explicitly assigned text model when that model is
 * enabled, tested and mapped to a live adapter. Main AI remains the universal
 * fallback and default. This resolver never treats non-AI resources as AI.
 */
export function createTaskAIResourceResolver({
  getTaskAIResourceAssignment = async () => null,
  runtimeRegistry,
  runtimeModelMapping = null,
  mainAIService,
} = {}) {
  if (typeof getTaskAIResourceAssignment !== "function") {
    throw new TypeError("getTaskAIResourceAssignment must be a function.");
  }
  if (!runtimeRegistry || typeof runtimeRegistry.executeModel !== "function") {
    throw new TypeError("A runtime AI provider registry is required.");
  }
  if (!mainAIService || typeof mainAIService.generate !== "function") {
    throw new TypeError("Main AI is required as the default and fallback executor.");
  }

  async function runMainAI(input, routing) {
    const result = await mainAIService.generate({
      mode: "main",
      responseLanguage: input.responseLanguage || "auto",
      maxOutputTokens: input.maxOutputTokens || 4000,
      thinkingLevel: input.thinkingLevel || "medium",
      message: input.message,
      requestId: input.requestId || null,
    });
    return Object.freeze({
      ...result,
      provider: result?.provider || "Main AI",
      model: result?.model || null,
      routing: Object.freeze({
        executor: "main-ai",
        requestedProviderId: routing.requestedProviderId || null,
        requestedModelKey: routing.requestedModelKey || null,
        actualProviderId: result?.providerId || "main",
        actualModel: result?.model || null,
        fallbackUsed: routing.fallbackUsed === true,
        fallbackReason: routing.fallbackReason || null,
        assignedResourceId: routing.assignedResourceId || null,
        assignedResourceType: routing.assignedResourceType || null,
        failure: routing.failure || null,
      }),
    });
  }

  return Object.freeze({
    async generateForTask({ ownerUserId, taskId, message, requestId = null, responseLanguage = "auto", maxOutputTokens = 4000, thinkingLevel = "medium", userPreferences = {} } = {}) {
      if (typeof message !== "string" || !message.trim()) {
        throw resolverError("A task execution message is required.", "TASK_EXECUTION_MESSAGE_REQUIRED", 400);
      }
      const assignment = await getTaskAIResourceAssignment({ ownerUserId, taskId });
      const preferences = userPreferences && typeof userPreferences === "object" && !Array.isArray(userPreferences) ? userPreferences : {};
      const requestedProviderId = String(preferences.providerId || "").trim().toLowerCase();
      const requestedModelKey = String(preferences.modelKey || "").trim();
      const explicitSelection = Boolean(requestedProviderId || requestedModelKey);
      if (explicitSelection && (!requestedProviderId || !requestedModelKey)) {
        throw resolverError("Both providerId and modelKey are required for an explicit AI model selection.", "USER_SELECTED_AI_MODEL_INCOMPLETE", 400);
      }
      const providerId = explicitSelection ? requestedProviderId : String(assignment?.provider_slug || assignment?.providerId || "").trim().toLowerCase();
      const modelKey = explicitSelection ? requestedModelKey : String(assignment?.model_key || assignment?.modelKey || "").trim();
      const assignmentId = explicitSelection ? null : assignment?.id ?? null;
      if (!providerId || !modelKey) {
        return runMainAI({ message, requestId, responseLanguage, maxOutputTokens, thinkingLevel }, {
          assignedResourceId: assignmentId,
          assignedResourceType: assignment?.resource_type || null,
        });
      }

      let eligible = false;
      let ineligibleReason = "MANAGED_MODEL_MAPPING_UNAVAILABLE";
      if (runtimeModelMapping && typeof runtimeModelMapping.resolveEligibleModels === "function") {
        const models = await runtimeModelMapping.resolveEligibleModels();
        eligible = Array.isArray(models) && models.some((item) =>
          String(item.providerId).toLowerCase() === providerId && String(item.modelKey) === modelKey);
        ineligibleReason = eligible ? null : "ASSIGNED_MODEL_NOT_ENABLED_AND_TESTED";
      } else {
        const model = runtimeRegistry.getModel?.(providerId, modelKey);
        eligible = Boolean(model?.configured && ["chat-completion", "chat", "reasoning", "generation", "coding", "code-generation", "analysis"].includes(String(model.capability || "").toLowerCase()));
        ineligibleReason = eligible ? null : "ASSIGNED_MODEL_NOT_AVAILABLE";
      }

      if (!eligible) {
        if (explicitSelection) {
          throw resolverError("The explicitly selected provider/model is unavailable. Aether will not silently substitute another model.", "USER_SELECTED_AI_MODEL_UNAVAILABLE", 409);
        }
        return runMainAI({ message, requestId, responseLanguage, maxOutputTokens, thinkingLevel }, {
          requestedProviderId: providerId,
          requestedModelKey: modelKey,
          fallbackUsed: true,
          fallbackReason: ineligibleReason,
          assignedResourceId: assignmentId,
          assignedResourceType: assignment?.resource_type || "AI_MODEL",
        });
      }

      try {
        const result = await runtimeRegistry.executeModel(providerId, modelKey, {
          messages: [{ role: "user", content: message }],
          maxOutputTokens,
          thinkingLevel,
          requestId,
        });
        return Object.freeze({
          ...result,
          provider: result?.provider || providerId,
          model: result?.model || result?.modelKey || modelKey,
          routing: Object.freeze({
            executor: "task-assigned-ai",
            requestedProviderId: providerId,
            requestedModelKey: modelKey,
            actualProviderId: result?.providerId || providerId,
            actualModel: result?.model || result?.modelKey || modelKey,
            fallbackUsed: false,
            fallbackReason: null,
            assignedResourceId: assignmentId,
            assignedResourceType: assignment?.resource_type || "AI_MODEL",
            failure: null,
          }),
        });
      } catch (error) {
        if (explicitSelection) {
          throw resolverError("The explicitly selected provider/model failed. Aether will not silently switch providers.", "USER_SELECTED_AI_MODEL_EXECUTION_FAILED", Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 502);
        }
        const failure = safeFailure(error);
        return runMainAI({ message, requestId, responseLanguage, maxOutputTokens, thinkingLevel }, {
          requestedProviderId: providerId,
          requestedModelKey: modelKey,
          fallbackUsed: true,
          fallbackReason: "ASSIGNED_MODEL_EXECUTION_FAILED",
          assignedResourceId: assignmentId,
          assignedResourceType: assignment?.resource_type || "AI_MODEL",
          failure,
        });
      }
    },
  });
}
