
import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database.js";

class AIProvider extends Model {}

AIProvider.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    slug: {
      type: DataTypes.TEXT,
      allowNull: false,
      unique: true,
    },
    provider_type: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: "external",
    },
    base_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    encrypted_api_key: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    encryption_iv: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    encryption_auth_tag: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    default_model: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    is_enabled: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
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
    modelName: "AIProvider",
    tableName: "ai_providers",
    timestamps: false,
    freezeTableName: true,
  }
);

export default AIProvider;
