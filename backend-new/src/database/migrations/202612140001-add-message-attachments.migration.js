import { DataTypes } from "sequelize";

/**
 * Additive migration: preserve existing messages and allow each message to
 * retain multiple Storage references. File bytes remain in Storage providers.
 */
export async function up({ context: queryInterface }) {
  await queryInterface.addColumn("messages", "attachments", {
    type: DataTypes.JSON,
    allowNull: false,
    defaultValue: [],
  });
}

export async function down({ context: queryInterface }) {
  await queryInterface.removeColumn("messages", "attachments");
}
