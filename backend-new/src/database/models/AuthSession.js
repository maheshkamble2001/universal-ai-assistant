
import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database.js";

class AuthSession extends Model {}

AuthSession.init(
  {
    id: {
      type: DataTypes.TEXT,
      primaryKey: true,
      allowNull: false,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    is_active: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    created_at: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    expires_at: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    revoked_at: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: "AuthSession",
    tableName: "auth_sessions",
    timestamps: false,
    freezeTableName: true,
  }
);

export default AuthSession;
