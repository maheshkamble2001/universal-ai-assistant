import { DataTypes, Sequelize } from "sequelize";

const registry = new WeakMap();

export function registerTaskCollectionModels(sequelize) {
  if (!(sequelize instanceof Sequelize)) throw new TypeError("A Supabase Sequelize connection is required.");
  const cached = registry.get(sequelize);
  if (cached) return cached;

  const TaskCollection = sequelize.models.TaskCollection || sequelize.define("TaskCollection", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    slug: { type: DataTypes.TEXT, allowNull: false, unique: true },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    owner_user_id: { type: DataTypes.INTEGER, allowNull: false },
    workspace_id: { type: DataTypes.INTEGER, allowNull: true },
    visibility: { type: DataTypes.TEXT, allowNull: false, defaultValue: "PRIVATE" },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_collections", timestamps: false, freezeTableName: true });

  const models = Object.freeze({ TaskCollection });
  registry.set(sequelize, models);
  return models;
}
