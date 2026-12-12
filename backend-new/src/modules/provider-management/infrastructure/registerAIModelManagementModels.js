import { DataTypes, Sequelize } from "sequelize";

/**
 * Registers the existing AI provider/model tables on their owning Prisma
 * PostgreSQL connection. Definitions never create or alter database tables.
 */
export function registerAIModelManagementModels(sequelize) {
  if (!(sequelize instanceof Sequelize)) {
    throw new TypeError("A Supabase Sequelize connection is required.");
  }
  const define = (name, tableName, attributes) => sequelize.models[name] || sequelize.define(name, attributes, {
    tableName, timestamps: false, freezeTableName: true,
  });
  const AIProvider = define("AIProvider", "ai_providers", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    slug: { type: DataTypes.TEXT, allowNull: false, unique: true },
    provider_type: { type: DataTypes.TEXT, allowNull: false, defaultValue: "external" },
    base_url: { type: DataTypes.TEXT, allowNull: true },
    encrypted_api_key: { type: DataTypes.TEXT, allowNull: true },
    encryption_iv: { type: DataTypes.TEXT, allowNull: true },
    encryption_auth_tag: { type: DataTypes.TEXT, allowNull: true },
    default_model: { type: DataTypes.TEXT, allowNull: true },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });
  const AIProviderReportingCredential = define("AIProviderReportingCredential", "ai_provider_reporting_credentials", {
    provider_slug: { type: DataTypes.TEXT, primaryKey: true },
    encrypted_api_key: { type: DataTypes.TEXT, allowNull: false },
    encryption_iv: { type: DataTypes.TEXT, allowNull: false },
    encryption_auth_tag: { type: DataTypes.TEXT, allowNull: false },
    updated_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });
  const AIModel = define("AIModel", "ai_models", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    provider_id: { type: DataTypes.INTEGER, allowNull: false },
    model_key: { type: DataTypes.TEXT, allowNull: false },
    display_name: { type: DataTypes.TEXT, allowNull: false },
    version_label: { type: DataTypes.TEXT, allowNull: true },
    configuration_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    last_test_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "unknown" },
    last_tested_at: { type: DataTypes.TEXT, allowNull: true },
    last_response_ms: { type: DataTypes.INTEGER, allowNull: true },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });
  const AIModelTestLog = define("AIModelTestLog", "ai_model_test_logs", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    model_id: { type: DataTypes.INTEGER, allowNull: false },
    success: { type: DataTypes.INTEGER, allowNull: false },
    response_ms: { type: DataTypes.INTEGER, allowNull: true },
    message: { type: DataTypes.TEXT, allowNull: false },
    tested_by: { type: DataTypes.INTEGER, allowNull: true },
    tested_at: { type: DataTypes.TEXT, allowNull: false },
  });
  if (!AIProvider.associations.models) AIProvider.hasMany(AIModel, { foreignKey: "provider_id", as: "models" });
  if (!AIModel.associations.provider) AIModel.belongsTo(AIProvider, { foreignKey: "provider_id", as: "provider" });
  if (!AIModel.associations.testLogs) AIModel.hasMany(AIModelTestLog, { foreignKey: "model_id", as: "testLogs" });
  if (!AIModelTestLog.associations.model) AIModelTestLog.belongsTo(AIModel, { foreignKey: "model_id", as: "model" });
  return Object.freeze({ AIProvider, AIModel, AIModelTestLog, AIProviderReportingCredential });
}
