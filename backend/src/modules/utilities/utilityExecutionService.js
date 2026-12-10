import {
  getUtilityDefinition,
  utilityCatalogLimits,
} from "./utilityCatalog.js";

function createUtilityError(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

function assertActor(scope, actor) {
  if (!actor || !Number.isSafeInteger(Number(actor.id)) || Number(actor.id) < 1) {
    throw createUtilityError("Authentication is required.", 401);
  }

  if (scope === "MASTER_ADMIN" && actor.isMasterAdmin !== true) {
    throw createUtilityError("Master Admin access is required for this utility.", 403);
  }

  if (scope === "AI_RUNTIME" && actor.isActive === false) {
    throw createUtilityError("This account is not active.", 403);
  }
}

function resolveAuthorizedProfile(database, profileId, actor) {
  if (profileId === undefined || profileId === null || profileId === "") {
    return null;
  }

  const id = Number(profileId);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw createUtilityError("Invalid AI Profile ID.", 400);
  }

  const profile = database.prepare(`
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
        ? = 1
        OR EXISTS (
          SELECT 1 FROM workspace_members wm
          WHERE wm.workspace_id = ap.workspace_id AND wm.user_id = ?
        )
        OR EXISTS (
          SELECT 1 FROM workspaces w
          WHERE w.id = ap.workspace_id AND w.owner_user_id = ?
        )
      )
  `).get(id, actor.isMasterAdmin === true ? 1 : 0, Number(actor.id), Number(actor.id));

  if (!profile) {
    throw createUtilityError("AI Profile not found or unavailable.", 404);
  }

  return profile;
}

export function createUtilityExecutor({ database, generateAIResponse } = {}) {
  if (!database || typeof database.prepare !== "function") {
    throw new TypeError("A database adapter is required.");
  }
  if (typeof generateAIResponse !== "function") {
    throw new TypeError("An AI response generator is required.");
  }

  return async function executeUtility({
    scope,
    utilityKey,
    actor,
    input,
    profileId = null,
    responseLanguage = "auto",
  }) {
    const definition = getUtilityDefinition(scope, utilityKey);
    if (!definition) {
      throw createUtilityError("Unknown utility for the requested environment.", 404);
    }

    assertActor(scope, actor);

    if (typeof input !== "string" || !input.trim() || input.trim().length > utilityCatalogLimits.maxInputLength) {
      throw createUtilityError(`Input must contain between 1 and ${utilityCatalogLimits.maxInputLength} characters.`, 400);
    }

    if (!utilityCatalogLimits.supportedResponseLanguages.includes(responseLanguage)) {
      throw createUtilityError("Unsupported response language.", 400);
    }

    const profile = resolveAuthorizedProfile(database, profileId, actor);
    const prompt = [
      `Utility: ${definition.name}`,
      `Purpose: ${definition.description}`,
      "Instructions:",
      definition.instruction,
      "User-provided task and context:",
      input.trim(),
      "Output requirements:",
      "- Be accurate and explicit about assumptions and limitations.",
      "- Do not claim to have accessed files, tools, sources, or systems that were not provided.",
      "- Do not execute code, modify files, change settings, activate Providers, or deploy resources.",
      "- Provide a practical, structured result.",
    ].join("\n\n");

    const result = await generateAIResponse(
      prompt,
      profile,
      [],
      responseLanguage,
      "",
      {},
    );

    if (!result?.body?.success || typeof result.body.data?.reply !== "string") {
      throw createUtilityError(
        result?.body?.message || "The AI Provider could not complete this utility request.",
        Number.isInteger(result?.status) ? result.status : 502,
      );
    }

    return {
      utility: {
        key: definition.key,
        name: definition.name,
        scope: definition.scope,
        capability: definition.capability,
      },
      result: {
        reply: result.body.data.reply,
        provider: result.body.data.provider || "Not reported",
        model: result.body.data.model || "Not reported",
      },
    };
  };
}
