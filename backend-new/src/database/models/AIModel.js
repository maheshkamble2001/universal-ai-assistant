
import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database.js";

class AIModel extends Model {}

AIModel.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    provider_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    model_key: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    display_name: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    version_label: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    configuration_json: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: "{}",
    },
    is_enabled: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    last_test_status: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: "unknown",
    },
    last_tested_at: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    last_response_ms: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "AIModel",
    tableName: "ai_models",
    timestamps: false,
    freezeTableName: true,
  }
);

export default AIModel;
