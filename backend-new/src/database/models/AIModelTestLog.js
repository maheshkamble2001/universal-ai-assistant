
import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database.js";

class AIModelTestLog extends Model {}

AIModelTestLog.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    model_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    success: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    response_ms: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    tested_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    tested_at: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "AIModelTestLog",
    tableName: "ai_model_test_logs",
    timestamps: false,
    freezeTableName: true,
  }
);

export default AIModelTestLog;
