import sequelize from "../../database/config/database.js";
import { User } from "../../database/models/index.js";

// Create a normal user.
// Public registration must never assign Master Admin privileges.
export async function createUser({ name, email, passwordHash }) {
  const user = await User.create({
    full_name: name.trim(),
    email: email.trim(),
    password_hash: passwordHash,
    role_id: 2,
    is_master_admin: 0,
    is_active: 1,
    created_at: sequelize.literal("CURRENT_TIMESTAMP"),
    updated_at: sequelize.literal("CURRENT_TIMESTAMP"),
  });

  return user.get({ plain: true });
}

// Find user by email.
// Existing SQLite email column uses COLLATE NOCASE.
export async function findUserByEmail(email) {
  return User.findOne({
    where: {
      email: email.trim(),
    },
    attributes: [
      "id",
      "full_name",
      "email",
      "password_hash",
      "role_id",
      "is_master_admin",
      "is_active",
      "created_at",
    ],
    raw: true,
  });
}

// Find user by ID without exposing password hash.
export async function findUserById(id) {
  return User.findByPk(id, {
    attributes: [
      "id",
      "full_name",
      "email",
      "role_id",
      "is_master_admin",
      "is_active",
      "created_at",
    ],
    raw: true,
  });
}
