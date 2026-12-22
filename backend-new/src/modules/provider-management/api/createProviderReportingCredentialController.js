import { encryptProviderCredential } from "../infrastructure/providerCredentialCrypto.js";

const ALLOWED = new Set(["openai", "anthropic"]);
const aadSlug = (slug) => slug + "-admin-reporting";

function serialize(row) {
  const source = row?.toJSON ? row.toJSON() : row || {};
  return {
    providerSlug: source.provider_slug,
    configured: Boolean(source.encrypted_api_key && source.encryption_iv && source.encryption_auth_tag),
    credentialType: "organization-reporting",
    updatedAt: source.updated_at || null,
  };
}

export function createProviderReportingCredentialController({ model, encryptionKey, encryptionKeyring = encryptionKey, auditLogger = null } = {}) {
  if (!model || typeof model.findByPk !== "function" || typeof model.upsert !== "function") {
    throw new TypeError("Provider reporting credential model is required.");
  }
  const actorId = (req) => Number(req.user?.id ?? req.auth?.userId ?? req.userId) || null;
  async function requireAudit() {
    if (typeof auditLogger !== "function") throw Object.assign(
      new Error("Provider credential audit storage is unavailable. No credential change was made."),
      { code: "PROVIDER_CREDENTIAL_AUDIT_UNAVAILABLE", status: 503 },
    );
  }
  function validateSlug(value) {
    const slug = String(value || "").trim().toLowerCase();
    if (!ALLOWED.has(slug)) throw Object.assign(new Error("Only OpenAI and Anthropic organization reporting credentials are supported."), {
      code: "UNSUPPORTED_REPORTING_PROVIDER", status: 400,
    });
    return slug;
  }
  return Object.freeze({
    async getStatus(req, res) {
      const providerSlug = validateSlug(req.params.providerSlug);
      const row = await model.findByPk(providerSlug);
      return res.status(200).json({ success: true, data: row ? serialize(row) : {
        providerSlug, configured: false, credentialType: "organization-reporting", updatedAt: null,
      } });
    },
    async save(req, res) {
      const providerSlug = validateSlug(req.params.providerSlug);
      const encrypted = encryptProviderCredential(req.body?.apiKey, encryptionKeyring, aadSlug(providerSlug));
      await requireAudit();
      const previous = await model.findByPk(providerSlug);
      const wasConfigured = Boolean(previous?.encrypted_api_key && previous?.encryption_iv && previous?.encryption_auth_tag);
      const now = new Date().toISOString();
      const values = {
        provider_slug: providerSlug,
        encrypted_api_key: encrypted.ciphertext,
        encryption_iv: encrypted.iv,
        encryption_auth_tag: encrypted.authTag,
        updated_by: actorId(req),
        created_at: previous?.created_at || now,
        updated_at: now,
      };
      await model.upsert(values);
      try {
        await auditLogger({
          actorUserId: actorId(req),
          action: wasConfigured ? "PROVIDER_REPORTING_CREDENTIAL_ROTATED" : "PROVIDER_REPORTING_CREDENTIAL_SAVED",
          entityId: null,
          outcome: "SUCCESS",
          metadata: { providerSlug, credentialPurpose: "organization-reporting", previouslyConfigured: wasConfigured, configured: true },
        });
      } catch (error) {
        try {
          if (previous) await model.upsert(previous.toJSON ? previous.toJSON() : previous);
          else await model.destroy({ where: { provider_slug: providerSlug } });
        } catch {
          throw Object.assign(new Error("Reporting credential audit failed and rollback also failed. Verify credential state before retrying."), {
            code: "PROVIDER_CREDENTIAL_AUDIT_ROLLBACK_FAILED", status: 503,
          });
        }
        throw Object.assign(new Error("Reporting credential audit could not be saved. The change was rolled back."), {
          code: "PROVIDER_CREDENTIAL_AUDIT_FAILED", status: 503, cause: error,
        });
      }
      return res.status(200).json({ success: true, message: "Organization reporting credential encrypted and saved.", data: serialize(values) });
    },
    async clear(req, res) {
      const providerSlug = validateSlug(req.params.providerSlug);
      const previous = await model.findByPk(providerSlug);
      if (!previous) return res.status(200).json({ success: true, changed: false, data: { providerSlug, configured: false } });
      await requireAudit();
      await model.destroy({ where: { provider_slug: providerSlug } });
      try {
        await auditLogger({
          actorUserId: actorId(req),
          action: "PROVIDER_REPORTING_CREDENTIAL_CLEARED",
          entityId: null,
          outcome: "SUCCESS",
          metadata: { providerSlug, credentialPurpose: "organization-reporting", previouslyConfigured: true, configured: false },
        });
      } catch (error) {
        try { await model.upsert(previous.toJSON ? previous.toJSON() : previous); }
        catch {
          throw Object.assign(new Error("Reporting credential audit failed and rollback also failed. Verify credential state before retrying."), {
            code: "PROVIDER_CREDENTIAL_AUDIT_ROLLBACK_FAILED", status: 503,
          });
        }
        throw Object.assign(new Error("Reporting credential audit could not be saved. The change was rolled back."), {
          code: "PROVIDER_CREDENTIAL_AUDIT_FAILED", status: 503, cause: error,
        });
      }
      return res.status(200).json({ success: true, changed: true, data: { providerSlug, configured: false } });
    },
  });
}
