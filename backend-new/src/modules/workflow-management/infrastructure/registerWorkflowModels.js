import { DataTypes } from "sequelize";

export function registerWorkflowModels(sequelize) {
  if (!sequelize || typeof sequelize.define !== "function") {
    throw new TypeError("A Supabase Sequelize connection is required.");
  }
  const define = (name, tableName, attributes) =>
    sequelize.models[name] || sequelize.define(name, attributes, {
      tableName, timestamps: false, freezeTableName: true,
    });

  const WorkflowDefinition = define("AetherWorkflowDefinition", "aether_workflow_definitions", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    workflow_key: { type: DataTypes.TEXT, allowNull: false, unique: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    area: { type: DataTypes.TEXT, allowNull: false, defaultValue: "General" },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    lifecycle_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    active_version_id: { type: DataTypes.BIGINT, allowNull: true },
    created_by: { type: DataTypes.BIGINT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  });
  const WorkflowVersion = define("AetherWorkflowVersion", "aether_workflow_versions", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    workflow_id: { type: DataTypes.BIGINT, allowNull: false },
    version_number: { type: DataTypes.INTEGER, allowNull: false },
    definition_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    change_summary: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "DRAFT" },
    created_by: { type: DataTypes.BIGINT, allowNull: true },
    approved_by: { type: DataTypes.BIGINT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    approved_at: { type: DataTypes.DATE, allowNull: true },
  });
  WorkflowDefinition.hasMany(WorkflowVersion, { foreignKey: "workflow_id", as: "versions" });
  WorkflowVersion.belongsTo(WorkflowDefinition, { foreignKey: "workflow_id", as: "workflow" });
  return Object.freeze({ WorkflowDefinition, WorkflowVersion });
}
