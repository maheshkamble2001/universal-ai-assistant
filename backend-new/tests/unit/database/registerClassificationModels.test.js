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
    assert.ok(models.typeRegistry);
    assert.ok(models.managementRegistry);
    assert.equal(models.managementRegistry.getTableName(), "classification_management_registry");
    for (const field of ["management_key", "type_key", "display_name", "definition", "purpose", "scope_json", "attributes_json", "relationships_json", "generation_rules_json", "validation_rules_json", "ai_instructions", "source", "status", "metadata_json"]) {
      assert.ok(models.managementRegistry.rawAttributes[field], `missing management registry field ${field}`);
    }
    assert.equal(models.typeRegistry.getTableName(), "classification_type_registry");
    for (const field of [
      "type_key", "display_name", "description", "dimension_key",
      "dimension_name", "purpose", "parent_type_key", "value_model",
      "supports_hierarchy", "supports_relationships", "visibility_scope",
      "owner_user_id", "workspace_id", "source", "status", "metadata_json",
    ]) {
      assert.ok(models.typeRegistry.rawAttributes[field], `missing registry field ${field}`);
    }
    assert.ok(models.typeValues);
    assert.equal(models.typeValues.getTableName(), "classification_type_values");
    for (const field of ["type_key", "name", "slug", "visibility_scope", "owner_user_id", "source", "status", "attributes_json"]) {
      assert.ok(models.typeValues.rawAttributes[field], `missing generic value field ${field}`);
    }
    assert.ok(models.typeCandidates);
    assert.equal(models.typeCandidates.getTableName(), "classification_type_candidates");
    for (const field of [
      "candidate_name", "candidate_key", "description", "proposed_dimension_key",
      "proposed_dimension_name", "candidate_kind", "purpose", "source",
      "review_status", "possible_duplicate_of", "overlap_notes",
      "proposed_type_key", "submitted_by", "reviewed_by", "review_notes",
      "metadata_json",
    ]) {
      assert.ok(models.typeCandidates.rawAttributes[field], `missing candidate field ${field}`);
    }
    assert.equal(sequelize.models.ClassificationProfession.associations.children.foreignKey, "parent_id");
  } finally {
    sequelize.close();
  }
});

test("requires a Sequelize connection", () => {
  assert.throws(() => registerClassificationModels({}), /Sequelize Supabase connection/);
});
