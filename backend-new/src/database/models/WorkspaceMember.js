
import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database.js";

class WorkspaceMember extends Model {}

WorkspaceMember.init(
  {
    workspace_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
    },
    user_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
    },
    membership_role: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: "MEMBER",
    },
    created_at: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "WorkspaceMember",
    tableName: "workspace_members",
    timestamps: false,
    freezeTableName: true,
  }
);

export default WorkspaceMember;
