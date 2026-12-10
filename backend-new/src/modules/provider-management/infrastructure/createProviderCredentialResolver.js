import { decryptProviderCredential } from "./providerCredentialCrypto.js";

/**
 * Resolves provider API keys from the managed provider table.
 * Database credentials take precedence over environment fallbacks. Plaintext
 * values remain in process memory only and are never returned by an API.
 */
export function createProviderCredentialResolver({ AIProvider, AIProviderReportingCredential = null, encryptionKey, env = process.env } = {}) {
  if (!AIProvider || typeof AIProvider.findOne !== "function") {
    throw new TypeError("AIProvider model is required for credential resolution.");
  }
  return Object.freeze({
    async resolve(providerSlug, fallbackEnvNames = []) {
      const slug = String(providerSlug ?? "").trim().toLowerCase();
      const provider = await AIProvider.findOne({ where: { slug } });
      if (provider?.encrypted_api_key && provider?.encryption_iv && provider?.encryption_auth_tag) {
        const value = decryptProviderCredential({
          version: 1,
          ciphertext: provider.encrypted_api_key,
          iv: provider.encryption_iv,
          authTag: provider.encryption_auth_tag,
        }, encryptionKey, slug);
        return Object.freeze({ value, source: "database" });
      }
      for (const name of fallbackEnvNames) {
        const value = String(env?.[name] ?? "").trim();
        if (value) return Object.freeze({ value, source: name });
      }
      return Object.freeze({ value: null, source: null });
    },
    async resolveReporting(providerSlug, fallbackEnvNames = []) {
      const slug = String(providerSlug ?? "").trim().toLowerCase();
      if (AIProviderReportingCredential?.findByPk) {
        const record = await AIProviderReportingCredential.findByPk(slug);
        if (record?.encrypted_api_key && record?.encryption_iv && record?.encryption_auth_tag) {
          const value = decryptProviderCredential({
            version: 1,
            ciphertext: record.encrypted_api_key,
            iv: record.encryption_iv,
            authTag: record.encryption_auth_tag,
          }, encryptionKey, slug + "-admin-reporting");
          return Object.freeze({ value, source: "database" });
        }
      }
      for (const name of fallbackEnvNames) {
        const value = String(env?.[name] ?? "").trim();
        if (value) return Object.freeze({ value, source: name });
      }
      return Object.freeze({ value: null, source: null });
    },
  });
}
