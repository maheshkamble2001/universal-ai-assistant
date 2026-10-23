
import db from "./src/config/database.js";

const roles = db.prepare("SELECT * FROM roles").all();

console.log("Existing roles:");
console.table(roles);
