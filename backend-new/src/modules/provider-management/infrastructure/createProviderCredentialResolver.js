import { decryptProviderCredential } from "./providerCredentialCrypto.js";

function storedCredential(provider) {
  const ciphertext = provider?.encrypted_api_key;
  if (typeof ciphertext !== "string") return null;
  return {
    version: ciphertext.startsWith("v2.") ? 2 : 1,
    ciphertext,
    iv: provider.encryption_iv,
    authTag: provider.encryption_auth_tag,
  };
}

/**
 * Resolves provider API keys from the managed provider table. The keyring
 * accepts an active key plus previous keys so old credentials remain readable
 * during a controlled rotation window.
 */
export function createProviderCredentialResolver({
  AIProvider,
  AIProviderReportingCredential = null,
  encryptionKey,
  encryptionKeyring = encryptionKey,
  env = process.env,
} = {}) {
  if (!AIProvider || typeof AIProvider.findOne !== "function") {
    throw new TypeError("AIProvider model is required for credential resolution.");
  }
  return Object.freeze({
    async resolve(providerSlug, fallbackEnvNames = []) {
      const slug = String(providerSlug ?? "").trim().toLowerCase();
      const provider = await AIProvider.findOne({ where: { slug } });
      const record = storedCredential(provider);
      if (record && provider?.encryption_iv && provider?.encryption_auth_tag) {
        const value = decryptProviderCredential(record, encryptionKeyring, slug);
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
        const reporting = await AIProviderReportingCredential.findByPk(slug);
        const record = storedCredential(reporting);
        if (record && reporting?.encryption_iv && reporting?.encryption_auth_tag) {
          const value = decryptProviderCredential(record, encryptionKeyring, slug + "-admin-reporting");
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
