import { decryptProviderCredential, encryptProviderCredential } from "./providerCredentialCrypto.js";
import { createProviderCredentialRotationPreview } from "./createProviderCredentialRotationPreview.js";

const ROTATION_AUDIT_ACTION = "PROVIDER_CREDENTIAL_KEY_ROTATION_EXECUTED";

function fail(message, code, status = 409) {
  throw Object.assign(new Error(message), { code, status });
}

function plain(row) {
  return row?.toJSON ? row.toJSON() : row || {};
}

function safeActorId(value) {
  if (value == null || value === "") return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Atomically re-encrypts configured provider and reporting credentials with the
 * active key. All models and the existing audit log must share one Sequelize
 * connection; no schema changes are performed.
 */
export function createProviderCredentialRotationService({
  AIProvider,
  AIProviderReportingCredential,
  AuditLog,
  encryptionKeyring,
} = {}) {
  const sequelize = AIProvider?.sequelize;
  if (!sequelize || typeof sequelize.transaction !== "function") {
    throw new TypeError("AIProvider must be registered on a transactional Sequelize connection.");
  }
  if (AIProviderReportingCredential?.sequelize !== sequelize || AuditLog?.sequelize !== sequelize) {
    throw new TypeError("Provider credentials and the existing audit log must share one Sequelize connection.");
  }
  if (typeof AuditLog.create !== "function") {
    throw new TypeError("Existing audit log model with create is required.");
  }
  const previewService = createProviderCredentialRotationPreview({
    AIProvider,
    AIProviderReportingCredential,
    encryptionKeyring,
  });

  return Object.freeze({
    preview: () => previewService.preview(),

    async rotate({ expectedPlanHash, actorUserId = null } = {}) {
      if (typeof expectedPlanHash !== "string" || !/^[a-f0-9]{64}$/.test(expectedPlanHash)) {
        fail("A valid credential rotation preview planHash is required.", "PROVIDER_CREDENTIAL_ROTATION_PLAN_REQUIRED", 400);
      }
      const initial = await previewService.preview();
      if (initial.planHash !== expectedPlanHash) {
        fail("Provider credentials changed after preview. Generate a new rotation preview.", "PROVIDER_CREDENTIAL_ROTATION_PLAN_STALE");
      }
      if (!initial.safeToRotate) {
        fail("Credential rotation is blocked because one or more stored credentials cannot be decrypted safely.", "PROVIDER_CREDENTIAL_ROTATION_BLOCKED");
      }
      if (initial.summary.ROTATION_REQUIRED === 0) {
        return Object.freeze({ planHash: initial.planHash, rotated: 0, providers: 0, reporting: 0, activeKeyId: initial.activeKeyId });
      }

      return sequelize.transaction(async (transaction) => {
        const lock = transaction.LOCK?.UPDATE;
        const queryOptions = { transaction, ...(lock ? { lock } : {}) };
        const [providers, reportingCredentials] = await Promise.all([
          AIProvider.findAll(queryOptions),
          AIProviderReportingCredential.findAll(queryOptions),
        ]);
        const lockedPreview = await previewService.preview({ transaction });
        if (lockedPreview.planHash !== expectedPlanHash) {
          fail("Provider credentials changed while rotation was being prepared. No credentials were changed.", "PROVIDER_CREDENTIAL_ROTATION_PLAN_STALE");
        }
        if (!lockedPreview.safeToRotate) {
          fail("Credential rotation is blocked because a stored credential failed validation.", "PROVIDER_CREDENTIAL_ROTATION_BLOCKED");
        }

        const providerById = new Map(providers.map((row) => [String(plain(row).id), row]));
        const reportingBySlug = new Map(reportingCredentials.map((row) => [String(plain(row).provider_slug).toLowerCase(), row]));
        let providerCount = 0;
        let reportingCount = 0;
        const rotatedAt = new Date().toISOString();

        for (const record of lockedPreview.records) {
          if (record.status !== "ROTATION_REQUIRED") continue;
          const row = record.kind === "provider" ? providerById.get(record.identity) : reportingBySlug.get(record.identity);
          if (!row) fail("A credential disappeared during rotation. No credentials were changed.", "PROVIDER_CREDENTIAL_ROTATION_PLAN_STALE");
          const source = plain(row);
          const aadSlug = record.kind === "provider" ? source.slug : String(source.provider_slug).toLowerCase() + "-admin-reporting";
          const plaintext = decryptProviderCredential({
            version: source.encrypted_api_key.startsWith("v2.") ? 2 : 1,
            ciphertext: source.encrypted_api_key,
            iv: source.encryption_iv,
            authTag: source.encryption_auth_tag,
          }, encryptionKeyring, aadSlug);
          const encrypted = encryptProviderCredential(plaintext, encryptionKeyring, aadSlug);
          const changes = {
            encrypted_api_key: encrypted.ciphertext,
            encryption_iv: encrypted.iv,
            encryption_auth_tag: encrypted.authTag,
            updated_at: rotatedAt,
          };
          if (record.kind === "reporting") changes.updated_by = safeActorId(actorUserId);
          await row.update(changes, { transaction });
          if (record.kind === "provider") providerCount += 1;
          else reportingCount += 1;
        }

        const rotated = providerCount + reportingCount;
        await AuditLog.create({
          actor_user_id: Number.isSafeInteger(Number(actorUserId)) ? Number(actorUserId) : null,
          action: ROTATION_AUDIT_ACTION,
          entity_type: "AI_PROVIDER_CREDENTIALS",
          entity_id: null,
          outcome: "SUCCESS",
          metadata_json: JSON.stringify({
            activeKeyId: encryptionKeyring.active.id,
            planHash: expectedPlanHash,
            rotated,
            providers: providerCount,
            reporting: reportingCount,
          }),
          created_at: rotatedAt,
        }, { transaction });

        return Object.freeze({
          planHash: expectedPlanHash,
          activeKeyId: encryptionKeyring.active.id,
          rotated,
          providers: providerCount,
          reporting: reportingCount,
        });
      });
    },
  });
}
