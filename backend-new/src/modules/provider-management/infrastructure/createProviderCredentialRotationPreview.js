import { createHash } from "node:crypto";
import { decryptProviderCredential } from "./providerCredentialCrypto.js";

function toPlain(row) {
  return row?.toJSON ? row.toJSON() : row || {};
}

function classifyEnvelope(ciphertext, activeKeyId) {
  if (typeof ciphertext !== "string") return "INCOMPLETE";
  const match = /^v2\.([a-zA-Z0-9_-]{1,32})\./.exec(ciphertext);
  if (!match) return "LEGACY_V1";
  return match[1] === activeKeyId ? "CURRENT" : "PREVIOUS_KEY";
}

function safeCode(error) {
  return typeof error?.code === "string" && /^[A-Z0-9_]{1,80}$/.test(error.code)
    ? error.code
    : "CREDENTIAL_VALIDATION_FAILED";
}

/**
 * Read-only inventory for a provider credential key rotation.
 * It validates that every stored credential can be decrypted with the configured
 * keyring, but never returns or logs plaintext or ciphertext.
 */
export function createProviderCredentialRotationPreview({
  AIProvider,
  AIProviderReportingCredential,
  encryptionKeyring,
} = {}) {
  if (!AIProvider || typeof AIProvider.findAll !== "function") {
    throw new TypeError("AIProvider model with findAll is required.");
  }
  if (!AIProviderReportingCredential || typeof AIProviderReportingCredential.findAll !== "function") {
    throw new TypeError("AIProviderReportingCredential model with findAll is required.");
  }
  if (!encryptionKeyring?.active?.id || !Buffer.isBuffer(encryptionKeyring.active.key)) {
    throw Object.assign(new Error("An active provider credential keyring is required."), {
      code: "PROVIDER_CREDENTIAL_ENCRYPTION_UNAVAILABLE",
      status: 503,
    });
  }

  return Object.freeze({
    async preview({ transaction = null } = {}) {
      const queryOptions = transaction ? { transaction } : undefined;
      const [providers, reportingCredentials] = await Promise.all([
        AIProvider.findAll(queryOptions),
        AIProviderReportingCredential.findAll(queryOptions),
      ]);
      const records = [];
      const fingerprints = [];
      const inspect = (kind, identity, row, aadSlug) => {
        const source = toPlain(row);
        const hasCredentialMaterial = Boolean(source.encrypted_api_key || source.encryption_iv || source.encryption_auth_tag);
        if (hasCredentialMaterial) fingerprints.push({
          kind, identity,
          ciphertext: source.encrypted_api_key ?? null,
          iv: source.encryption_iv ?? null,
          authTag: source.encryption_auth_tag ?? null,
        });
        const configured = Boolean(source.encrypted_api_key && source.encryption_iv && source.encryption_auth_tag);
        if (!configured) {
          if (source.encrypted_api_key || source.encryption_iv || source.encryption_auth_tag) {
            records.push({ kind, identity, status: "BLOCKED", reason: "INCOMPLETE_ENCRYPTED_RECORD" });
          }
          return;
        }
        const envelope = classifyEnvelope(source.encrypted_api_key, encryptionKeyring.active.id);
        try {
          decryptProviderCredential({
            version: source.encrypted_api_key.startsWith("v2.") ? 2 : 1,
            ciphertext: source.encrypted_api_key,
            iv: source.encryption_iv,
            authTag: source.encryption_auth_tag,
          }, encryptionKeyring, aadSlug);
          records.push({
            kind,
            identity,
            status: envelope === "CURRENT" ? "CURRENT" : "ROTATION_REQUIRED",
            reason: envelope === "CURRENT" ? null : envelope,
          });
        } catch (error) {
          records.push({ kind, identity, status: "BLOCKED", reason: safeCode(error) });
        }
      };

      for (const row of providers) {
        const source = toPlain(row);
        inspect("provider", String(source.id), source, source.slug);
      }
      for (const row of reportingCredentials) {
        const source = toPlain(row);
        const slug = String(source.provider_slug || "").trim().toLowerCase();
        inspect("reporting", slug, source, slug + "-admin-reporting");
      }

      const summary = records.reduce((result, record) => {
        result.total += 1;
        result[record.status] += 1;
        return result;
      }, { total: 0, CURRENT: 0, ROTATION_REQUIRED: 0, BLOCKED: 0 });
      const planHash = createHash("sha256").update(JSON.stringify({
        activeKeyId: encryptionKeyring.active.id,
        credentials: fingerprints.sort((a, b) => (a.kind + ":" + a.identity).localeCompare(b.kind + ":" + b.identity)),
      })).digest("hex");
      return Object.freeze({
        activeKeyId: encryptionKeyring.active.id,
        planHash,
        summary: Object.freeze(summary),
        records: Object.freeze(records.map((record) => Object.freeze(record))),
        safeToRotate: summary.BLOCKED === 0,
      });
    },
  });
}
