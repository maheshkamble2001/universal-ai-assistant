import test from "node:test";
import assert from "node:assert/strict";
import { createProviderCredentialRotationService } from "./createProviderCredentialRotationService.js";
import { decryptProviderCredential, encryptProviderCredential } from "./providerCredentialCrypto.js";

const oldKey = Buffer.alloc(32, 3);
const activeKey = Buffer.alloc(32, 8);
const keyring = {
  active: { id: "active-2026", key: activeKey },
  previous: [{ id: "legacy", key: oldKey }],
};

function makeRow(values) {
  return {
    ...values,
    toJSON() {
      return Object.fromEntries(Object.entries(this).filter(([key]) => key !== "update" && key !== "toJSON"));
    },
    async update(changes) {
      Object.assign(this, changes);
      return this;
    },
  };
}

function setup({ providers = [], reporting = [], auditFailure = false } = {}) {
  const sequelize = {
    async transaction(callback) {
      const snapshots = [...providers, ...reporting].map((row) => [row, row.toJSON()]);
      const auditLength = auditRows.length;
      try {
        return await callback({ LOCK: { UPDATE: "UPDATE" } });
      } catch (error) {
        for (const [row, snapshot] of snapshots) {
          for (const key of Object.keys(row)) {
            if (key !== "update" && key !== "toJSON") delete row[key];
          }
          Object.assign(row, snapshot);
        }
        auditRows.length = auditLength;
        throw error;
      }
    },
  };
  const auditRows = [];
  const AIProvider = {
    sequelize,
    async findAll() { return providers; },
  };
  const AIProviderReportingCredential = {
    sequelize,
    async findAll() { return reporting; },
  };
  const AuditLog = {
    sequelize,
    async create(values) {
      if (auditFailure) throw new Error("audit unavailable");
      auditRows.push(values);
      return values;
    },
  };
  return {
    service: createProviderCredentialRotationService({ AIProvider, AIProviderReportingCredential, AuditLog, encryptionKeyring: keyring }),
    auditRows,
  };
}

function decryptRow(row, slug) {
  return decryptProviderCredential({
    version: row.encrypted_api_key.startsWith("v2.") ? 2 : 1,
    ciphertext: row.encrypted_api_key,
    iv: row.encryption_iv,
    authTag: row.encryption_auth_tag,
  }, keyring, slug);
}

test("rotates legacy provider and reporting credentials atomically and writes one safe audit event", async () => {
  const providerSecret = "provider-private-secret";
  const reportingSecret = "reporting-private-secret";
  const providerEncrypted = encryptProviderCredential(providerSecret, oldKey, "anthropic");
  const reportingEncrypted = encryptProviderCredential(reportingSecret, oldKey, "openai-admin-reporting");
  const provider = makeRow({
    id: 7, slug: "anthropic", encrypted_api_key: providerEncrypted.ciphertext,
    encryption_iv: providerEncrypted.iv, encryption_auth_tag: providerEncrypted.authTag,
  });
  const reporting = makeRow({
    provider_slug: "openai", encrypted_api_key: reportingEncrypted.ciphertext,
    encryption_iv: reportingEncrypted.iv, encryption_auth_tag: reportingEncrypted.authTag,
  });
  const { service, auditRows } = setup({ providers: [provider], reporting: [reporting] });
  const preview = await service.preview();
  const result = await service.rotate({ expectedPlanHash: preview.planHash, actorUserId: 42 });

  assert.deepEqual(result, {
    planHash: preview.planHash, activeKeyId: "active-2026", rotated: 2, providers: 1, reporting: 1,
  });
  assert.equal(provider.encrypted_api_key.startsWith("v2.active-2026."), true);
  assert.equal(reporting.encrypted_api_key.startsWith("v2.active-2026."), true);
  assert.equal(decryptRow(provider, "anthropic"), providerSecret);
  assert.equal(decryptRow(reporting, "openai-admin-reporting"), reportingSecret);
  assert.equal(auditRows.length, 1);
  assert.equal(auditRows[0].actor_user_id, 42);
  assert.equal(auditRows[0].action, "PROVIDER_CREDENTIAL_KEY_ROTATION_EXECUTED");
  assert.equal(auditRows[0].metadata_json.includes(providerSecret), false);
  assert.equal(auditRows[0].metadata_json.includes(providerEncrypted.ciphertext), false);
});

test("rejects stale plans without changing stored credentials", async () => {
  const encrypted = encryptProviderCredential("provider-secret", oldKey, "anthropic");
  const provider = makeRow({
    id: 8, slug: "anthropic", encrypted_api_key: encrypted.ciphertext,
    encryption_iv: encrypted.iv, encryption_auth_tag: encrypted.authTag,
  });
  const { service, auditRows } = setup({ providers: [provider] });
  const preview = await service.preview();
  provider.encrypted_api_key = "tampered-after-preview";
  await assert.rejects(
    service.rotate({ expectedPlanHash: preview.planHash }),
    { code: "PROVIDER_CREDENTIAL_ROTATION_PLAN_STALE" },
  );
  assert.equal(provider.encrypted_api_key, "tampered-after-preview");
  assert.equal(auditRows.length, 0);
});

test("refuses rotation when any credential is blocked", async () => {
  const encrypted = encryptProviderCredential("unknown-secret", {
    active: { id: "unknown-key", key: Buffer.alloc(32, 9) }, previous: [],
  }, "anthropic");
  const provider = makeRow({
    id: 9, slug: "anthropic", encrypted_api_key: encrypted.ciphertext,
    encryption_iv: encrypted.iv, encryption_auth_tag: encrypted.authTag,
  });
  const { service, auditRows } = setup({ providers: [provider] });
  const preview = await service.preview();
  await assert.rejects(
    service.rotate({ expectedPlanHash: preview.planHash }),
    { code: "PROVIDER_CREDENTIAL_ROTATION_BLOCKED" },
  );
  assert.equal(provider.encrypted_api_key, encrypted.ciphertext);
  assert.equal(auditRows.length, 0);
});

test("rolls back credential updates when the audit write fails", async () => {
  const encrypted = encryptProviderCredential("provider-secret", oldKey, "anthropic");
  const provider = makeRow({
    id: 10, slug: "anthropic", encrypted_api_key: encrypted.ciphertext,
    encryption_iv: encrypted.iv, encryption_auth_tag: encrypted.authTag,
  });
  const { service } = setup({ providers: [provider], auditFailure: true });
  const preview = await service.preview();
  await assert.rejects(service.rotate({ expectedPlanHash: preview.planHash }), /audit unavailable/);
  assert.equal(provider.encrypted_api_key, encrypted.ciphertext);
});
