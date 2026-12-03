
import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database.js";

class AIProfile extends Model {}

AIProfile.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    workspace_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    name: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    provider_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    model: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    system_instructions: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: "",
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
    modelName: "AIProfile",
    tableName: "ai_profiles",
    timestamps: false,
    freezeTableName: true,
  }
);

export default AIProfile;
