import test from "node:test";
import assert from "node:assert/strict";
import { Sequelize } from "sequelize";
import { registerAIModelManagementModels } from "./registerAIModelManagementModels.js";

test("registers existing provider/model/test-log tables on Prisma connection without syncing", async () => {
  const prisma = new Sequelize("postgres://test:test@127.0.0.1:5432/prisma_models_test", { dialect: "postgres", logging: false });
  try {
    const models = registerAIModelManagementModels(prisma);
    assert.equal(models.AIProvider.sequelize, prisma);
    assert.equal(models.AIModel.sequelize, prisma);
    assert.equal(models.AIModelTestLog.sequelize, prisma);
    assert.equal(models.AIProviderReportingCredential.sequelize, prisma);
    assert.equal(models.AIProviderReportingCredential.tableName, "ai_provider_reporting_credentials");
    assert.equal(models.AIModel.associations.provider.target, models.AIProvider);
    assert.equal(models.AIModel.associations.testLogs.target, models.AIModelTestLog);
    assert.equal(models.AIModelTestLog.associations.model.target, models.AIModel);
    assert.equal(prisma.models.AIModel, models.AIModel);
  } finally {
    await prisma.close();
  }
});

test("registration is idempotent on the same Prisma connection", async () => {
  const prisma = new Sequelize("postgres://test:test@127.0.0.1:5432/prisma_models_idempotent_test", { dialect: "postgres", logging: false });
  try {
    const first = registerAIModelManagementModels(prisma);
    const second = registerAIModelManagementModels(prisma);
    assert.equal(first.AIModel, second.AIModel);
    assert.equal(first.AIProvider, second.AIProvider);
  } finally {
    await prisma.close();
  }
});

test("rejects a non-Sequelize connection", () => {
  assert.throws(() => registerAIModelManagementModels({}), /Supabase Sequelize connection/);
});
