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

export function createProviderCredentialController({ models, encryptionKey } = {}) {
  if (!models?.AIProvider) throw new TypeError("AI provider model is required.");
  const { AIProvider } = models;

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
      const encrypted = encryptProviderCredential(apiKey, encryptionKey, provider.slug);
      const now = new Date().toISOString();
      await provider.update({
        encrypted_api_key: encrypted.ciphertext,
        encryption_iv: encrypted.iv,
        encryption_auth_tag: encrypted.authTag,
        updated_at: now,
      });
      return res.status(200).json({
        success: true,
        message: "Provider credential encrypted and saved.",
        data: serializeCredentialStatus(provider),
      });
    },

    async clear(req, res) {
      const provider = await findProvider(req.params.providerId);
      const now = new Date().toISOString();
      await provider.update({
        encrypted_api_key: null,
        encryption_iv: null,
        encryption_auth_tag: null,
        updated_at: now,
      });
      return res.status(200).json({
        success: true,
        message: "Provider credential cleared.",
        data: serializeCredentialStatus(provider),
      });
    },
  });
}
