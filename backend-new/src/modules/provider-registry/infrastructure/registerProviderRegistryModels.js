import { DataTypes, Sequelize } from "sequelize";

/**
 * Registers only the Provider Registry models on its assigned Prisma PostgreSQL
 * connection. Definitions do not create, sync, or alter database tables.
 */
export function registerProviderRegistryModels(sequelize) {
  if (!(sequelize instanceof Sequelize)) throw new TypeError("A Supabase Sequelize connection is required.");
  const define = (name, tableName, attributes) => sequelize.models[name] || sequelize.define(name, attributes, {
    tableName, timestamps: false, freezeTableName: true,
  });
  const ProviderRegistry = define("ProviderRegistry", "provider_registry", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    owner_user_id: { type: DataTypes.INTEGER, allowNull: true },
    legacy_provider_id: { type: DataTypes.INTEGER, allowNull: true },
    slug: { type: DataTypes.TEXT, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    company: { type: DataTypes.TEXT, allowNull: true },
    provider_type: { type: DataTypes.TEXT, allowNull: false, defaultValue: "cloud" },
    description: { type: DataTypes.TEXT, allowNull: true },
    website_url: { type: DataTypes.TEXT, allowNull: true },
    documentation_url: { type: DataTypes.TEXT, allowNull: true },
    lifecycle_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    source_verification_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "UNVERIFIED" },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });
  const ProviderRegistryRegenerationRun = define("ProviderRegistryRegenerationRun", "provider_registry_regeneration_runs", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "PREVIEW" },
    preview_json: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    applied_at: { type: DataTypes.TEXT, allowNull: true },
  });
  return Object.freeze({ ProviderRegistry, ProviderRegistryRegenerationRun });
}
