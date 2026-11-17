import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import db from "../src/config/database.js";
import { hashPassword } from "../src/utils/password.js";

const rl = readline.createInterface({ input, output });

try {
  const fullName = (await rl.question("Full name: ")).trim();
  const email = (await rl.question("Email: ")).trim().toLowerCase();
  const password = await rl.question("Password (minimum 12 characters): ");

  if (!fullName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid name and email.");
  }

  if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error(
      "Password must contain at least 12 characters and no more than 72 UTF-8 bytes.",
    );
  }

  const masterRole = db
    .prepare("SELECT id FROM roles WHERE name = ?")
    .get("MASTER_ADMIN");

  if (!masterRole) {
    throw new Error("MASTER_ADMIN role was not found.");
  }

  const existingUser = db
    .prepare("SELECT id FROM users WHERE email = ? COLLATE NOCASE")
    .get(email);

  if (existingUser) {
    throw new Error("This email is already registered. No changes made.");
  }

  const passwordHash = await hashPassword(password);

  const createAdmin = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO users (
        full_name,
        email,
        password_hash,
        role_id,
        is_master_admin,
        is_active
      )
      VALUES (?, ?, ?, ?, 1, 1)
    `).run(fullName, email, passwordHash, masterRole.id);

    return result.lastInsertRowid;
  });

  const adminId = createAdmin();

  console.log("\\nMaster Admin created successfully.");
  console.log("User ID:", adminId);
  console.log("Role: MASTER_ADMIN");
  console.log("Account active: Yes");
  console.log("Password was stored as a bcrypt hash.");
} catch (error) {
  console.error("\\nCould not create Master Admin:", error.message);
  process.exitCode = 1;
} finally {
  rl.close();
}
