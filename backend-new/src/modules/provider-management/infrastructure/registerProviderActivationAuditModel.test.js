import test from "node:test";
import assert from "node:assert/strict";
import { Sequelize } from "sequelize";
import { registerProviderActivationAuditModel } from "./registerProviderActivationAuditModel.js";

test("registers the existing Supabase audit_logs model without schema synchronization", async () => {
  const supabase = new Sequelize("postgres://test:test@127.0.0.1:5432/supabase_audit_test", {
    dialect: "postgres", logging: false,
  });
  try {
    const audit = registerProviderActivationAuditModel(supabase);
    assert.equal(audit.AuditLog.sequelize, supabase);
    assert.equal(audit.AuditLog.tableName, "audit_logs");
    const inserted = [];
    audit.AuditLog.create = async (values) => { inserted.push(values); return values; };
    await audit.record({
      actorUserId: 7,
      action: "PROVIDER_ACTIVATED",
      entityId: 42,
      outcome: "SUCCESS",
      metadata: { providerSlug: "anthropic", previousEnabled: false, enabled: true },
    });
    assert.equal(inserted[0].actor_user_id, 7);
    assert.equal(inserted[0].entity_type, "AI_PROVIDER");
    assert.equal(inserted[0].entity_id, "42");
    assert.equal(JSON.parse(inserted[0].metadata_json).enabled, true);
    assert.equal(inserted[0].metadata_json.includes("apiKey"), false);
  } finally {
    await supabase.close();
  }
});

test("rejects a non-Sequelize audit database connection", () => {
  assert.throws(() => registerProviderActivationAuditModel({}), /Supabase Sequelize connection/);
});
