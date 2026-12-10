import test from "node:test";
import assert from "node:assert/strict";
import { Sequelize } from "sequelize";
import { CLASSIFICATION_TYPES, registerClassificationModels } from "../../../src/database/models/registerClassificationModels.js";

test("registers every independent classification model without syncing schema", () => {
  const sequelize = new Sequelize("postgres://user:pass@localhost:5432/test", { logging: false });
  try {
    const models = registerClassificationModels(sequelize);
    assert.equal(CLASSIFICATION_TYPES.length, 20);
    for (const definition of CLASSIFICATION_TYPES) {
      assert.ok(models[definition.key], `missing model ${definition.key}`);
      assert.equal(models[definition.key].getTableName(), definition.tableName);
      assert.ok(models[definition.key].rawAttributes.parent_id);
      assert.ok(models[definition.key].rawAttributes.source);
      assert.ok(models[definition.key].rawAttributes.owner_user_id);
    }
    assert.ok(models.relationships);
    assert.ok(models.aliases);
    assert.ok(models.generationRuns);
    assert.equal(sequelize.models.ClassificationProfession.associations.children.foreignKey, "parent_id");
  } finally {
    sequelize.close();
  }
});

test("requires a Sequelize connection", () => {
  assert.throws(() => registerClassificationModels({}), /Sequelize Supabase connection/);
});
