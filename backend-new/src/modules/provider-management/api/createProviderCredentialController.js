import { encryptProviderCredential } from "../infrastructure/providerCredentialCrypto.js";

function serializeCredentialStatus(provider) {
  const source = provider?.toJSON ? provider.toJSON() : provider || {};
  const configured = Boolean(source.encrypted_api_key && source.encryption_iv && source.encryption_auth_tag);
  return {
    providerId: source.id,
    providerName: source.name,
    providerSlug: source.slug,
    configured,
    credentialType: configured ? "api-key" : null,
    updatedAt: configured ? source.updated_at : null,
  };
}

export function createProviderCredentialController({ models, encryptionKey, encryptionKeyring = encryptionKey, auditLogger = null } = {}) {
  if (!models?.AIProvider) throw new TypeError("AI provider model is required.");
  const { AIProvider } = models;

  const actorId = (req) => Number(req.user?.id ?? req.auth?.userId ?? req.userId) || null;

  async function requireAudit() {
    if (typeof auditLogger !== "function") {
      throw Object.assign(new Error("Provider credential audit storage is unavailable. No credential change was made."), {
        code: "PROVIDER_CREDENTIAL_AUDIT_UNAVAILABLE", status: 503,
      });
    }
  }

  async function updateWithAudit({ provider, req, changes, action, metadata }) {
    await requireAudit();
    const previous = {
      encrypted_api_key: provider.encrypted_api_key ?? null,
      encryption_iv: provider.encryption_iv ?? null,
      encryption_auth_tag: provider.encryption_auth_tag ?? null,
      updated_at: provider.updated_at ?? null,
    };
    await provider.update(changes);
    try {
      await auditLogger({
        actorUserId: actorId(req),
        action,
        entityId: provider.id,
        outcome: "SUCCESS",
        metadata: { providerSlug: provider.slug, ...metadata },
      });
    } catch (auditError) {
      try {
        await provider.update(previous);
      } catch {
        throw Object.assign(new Error("Credential audit failed and credential rollback also failed. Verify provider credential state before retrying."), {
          code: "PROVIDER_CREDENTIAL_AUDIT_ROLLBACK_FAILED", status: 503,
        });
      }
      throw Object.assign(new Error("Credential audit could not be saved. The credential change was rolled back."), {
        code: "PROVIDER_CREDENTIAL_AUDIT_FAILED", status: 503, cause: auditError,
      });
    }
  }

  async function findProvider(providerId) {
    const id = Number(providerId);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw Object.assign(new Error("A valid providerId is required."), { code: "INVALID_PROVIDER_ID", status: 400 });
    }
    const provider = await AIProvider.findByPk(id);
    if (!provider) throw Object.assign(new Error("The selected AI provider was not found."), {
      code: "AI_PROVIDER_NOT_FOUND", status: 404,
    });
    return provider;
  }

  return Object.freeze({
    async getStatus(req, res) {
      const provider = await findProvider(req.params.providerId);
      return res.status(200).json({ success: true, data: serializeCredentialStatus(provider) });
    },

    async save(req, res) {
      const provider = await findProvider(req.params.providerId);
      const apiKey = req.body?.apiKey;
      const encrypted = encryptProviderCredential(apiKey, encryptionKeyring, provider.slug);
      const wasConfigured = Boolean(provider.encrypted_api_key && provider.encryption_iv && provider.encryption_auth_tag);
      const now = new Date().toISOString();
      await updateWithAudit({
        provider,
        req,
        action: wasConfigured ? "PROVIDER_CREDENTIAL_ROTATED" : "PROVIDER_CREDENTIAL_SAVED",
        metadata: { previouslyConfigured: wasConfigured, configured: true },
        changes: {
          encrypted_api_key: encrypted.ciphertext,
          encryption_iv: encrypted.iv,
          encryption_auth_tag: encrypted.authTag,
          updated_at: now,
        },
      });
      return res.status(200).json({
        success: true,
        message: "Provider credential encrypted and saved.",
        data: serializeCredentialStatus(provider),
      });
    },

    async clear(req, res) {
      const provider = await findProvider(req.params.providerId);
      const wasConfigured = Boolean(provider.encrypted_api_key && provider.encryption_iv && provider.encryption_auth_tag);
      if (wasConfigured) {
        await updateWithAudit({
          provider,
          req,
          action: "PROVIDER_CREDENTIAL_CLEARED",
          metadata: { previouslyConfigured: true, configured: false },
          changes: {
            encrypted_api_key: null,
            encryption_iv: null,
            encryption_auth_tag: null,
            updated_at: new Date().toISOString(),
          },
        });
      }
      return res.status(200).json({
        success: true,
        message: "Provider credential cleared.",
        data: serializeCredentialStatus(provider),
        changed: wasConfigured,
      });
    },
  });
}
