
import db from "./src/config/database.js";

const tables = db
  .prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
  )
  .all();

const roles = db
  .prepare("SELECT name FROM roles ORDER BY id")
  .all();

const permissions = db
  .prepare("SELECT name FROM permissions ORDER BY id")
  .all();

console.log("\nDatabase tables:");
console.table(tables);

console.log("\nRoles:");
console.table(roles);
// 

console.log("\nPermissions:");
console.table(permissions);

db.close();
