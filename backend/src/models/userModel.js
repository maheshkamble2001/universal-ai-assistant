
import db from "../config/database.js";

// Keep the existing users table structure.
// Do not drop or recreate the table.

export function createUser({ name, email, passwordHash }) {
  const stmt = db.prepare(`
    INSERT INTO users (
      full_name,
      email,
      password_hash,
      role_id,
      is_master_admin,
      is_active
    )
    VALUES (?, ?, ?, ?, 0, 1)
  `);

  return stmt.run(
    name.trim(),
    email.trim(),
    passwordHash,
    2
  );
}

export function findUserByEmail(email) {
  return db.prepare(`
    SELECT
      id,
      full_name,
      email,
      password_hash,
      role_id,
      is_master_admin,
      is_active,
      created_at
    FROM users
    WHERE email = ? COLLATE NOCASE
  `).get(email.trim());
}

export function findUserById(id) {
  return db.prepare(`
    SELECT
      id,
      full_name,
      email,
      role_id,
      is_master_admin,
      is_active,
      created_at
    FROM users
    WHERE id = ?
  `).get(id);
}
