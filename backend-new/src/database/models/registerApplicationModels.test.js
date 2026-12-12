import test from "node:test";
import assert from "node:assert/strict";
import { Sequelize } from "sequelize";
import { registerApplicationModels } from "./registerApplicationModels.js";
import { registerAIModelManagementModels } from "../../modules/provider-management/infrastructure/registerAIModelManagementModels.js";

function createConnection(database) {
  return new Sequelize(`postgres://test:test@127.0.0.1:5432/${database}`, {
    dialect: "postgres",
    logging: false,
    retry: { max: 0 },
  });
}

test("registers application models on their owning database connections", async () => {
  const neon = createConnection("neon_test");
  const prisma = createConnection("prisma_test");
  const supabase = createConnection("supabase_test");

  try {
    const models = registerApplicationModels({ neon, prisma, supabase });

    assert.equal(models.neon.User.sequelize, neon);
    assert.equal(models.neon.AuthSession.sequelize, neon);
    assert.equal(models.prisma.AIProvider.sequelize, prisma);
    assert.equal(models.prisma.ProviderRegistry.sequelize, prisma);
    assert.equal(models.supabase.Conversation.sequelize, supabase);
    assert.equal(models.supabase.AuditLog.sequelize, supabase);
    assert.equal(models.supabase.ApprovalRequest.sequelize, supabase);
    assert.equal(models.supabase.KnowledgeDocument.sequelize, supabase);
    assert.equal(models.supabase.StorageProviderAccount.sequelize, supabase);
    assert.equal(models.supabase.classification.professions.sequelize, supabase);
    assert.equal(models.supabase.classification.roles.sequelize, supabase);
    assert.equal(models.supabase.classification.relationships.sequelize, supabase);
    assert.equal(models.supabase.classification.aliases.sequelize, supabase);
    assert.equal(models.supabase.classification.generationRuns.sequelize, supabase);

    assert.equal(models.neon.AuthSession.associations.user.target, models.neon.User);
    assert.equal(models.prisma.AIModel.associations.provider.target, models.prisma.AIProvider);
    assert.equal(models.supabase.Message.associations.conversation.target, models.supabase.Conversation);

    // Cross-database references are scalar IDs, never Sequelize associations.
    assert.equal(models.prisma.AIProfile.associations.workspace, undefined);
    assert.equal(models.supabase.Conversation.associations.user, undefined);
    assert.equal(models.supabase.Conversation.associations.profile, undefined);
  } finally {
    await Promise.all([neon.close(), prisma.close(), supabase.close()]);
  }
});

test("reuses Provider Management AI models without duplicate associations", async () => {
  const neon = createConnection("neon_shared_ai_test");
  const prisma = createConnection("prisma_shared_ai_test");
  const supabase = createConnection("supabase_shared_ai_test");

  try {
    const providerModels = registerAIModelManagementModels(prisma);
    const models = registerApplicationModels({ neon, prisma, supabase });

    assert.equal(models.prisma.AIProvider, providerModels.AIProvider);
    assert.equal(models.prisma.AIModel, providerModels.AIModel);
    assert.equal(models.prisma.AIModelTestLog, providerModels.AIModelTestLog);
    assert.equal(models.prisma.AIProvider.associations.models.target, models.prisma.AIModel);
    assert.equal(models.prisma.AIModel.associations.provider.target, models.prisma.AIProvider);
    assert.equal(models.prisma.AIModel.associations.testLogs.target, models.prisma.AIModelTestLog);
    assert.equal(models.prisma.AIProvider.associations.profiles.target, models.prisma.AIProfile);
  } finally {
    await Promise.all([neon.close(), prisma.close(), supabase.close()]);
  }
});

test("registration is idempotent for the same connection tuple", async () => {
  const neon = createConnection("neon_idempotent_test");
  const prisma = createConnection("prisma_idempotent_test");
  const supabase = createConnection("supabase_idempotent_test");

  try {
    const first = registerApplicationModels({ neon, prisma, supabase });
    const second = registerApplicationModels({ neon, prisma, supabase });
    assert.equal(second, first);
  } finally {
    await Promise.all([neon.close(), prisma.close(), supabase.close()]);
  }
});

test("rejects a registry tuple that reuses Neon with different external connections", async () => {
  const neon = createConnection("neon_mismatch_test");
  const prisma = createConnection("prisma_mismatch_test");
  const supabase = createConnection("supabase_mismatch_test");
  const otherPrisma = createConnection("other_prisma_mismatch_test");

  try {
    registerApplicationModels({ neon, prisma, supabase });
    assert.throws(
      () => registerApplicationModels({ neon, prisma: otherPrisma, supabase }),
      /already registered with different database connections/,
    );
  } finally {
    await Promise.all([neon.close(), prisma.close(), supabase.close(), otherPrisma.close()]);
  }
});
