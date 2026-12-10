import { getApplicationModels } from "../../database/models/applicationModels.js";

// Neon PostgreSQL owns user identity. Public registration can only create
// standard USER accounts; it can never grant Master Admin privileges.
export async function createUser({ name, email, passwordHash }) {
  const { User } = getApplicationModels().neon;
  const user = await User.create({
    full_name: name.trim(),
    email: email.trim().toLowerCase(),
    password_hash: passwordHash,
    role_id: 2,
    is_master_admin: 0,
    is_active: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  return user.get({ plain: true });
}

export async function findUserByEmail(email) {
  const { User } = getApplicationModels().neon;
  return User.findOne({
    where: { email: email.trim().toLowerCase() },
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

// Find user by ID without exposing the password hash.
export async function findUserById(id) {
  const { User } = getApplicationModels().neon;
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
