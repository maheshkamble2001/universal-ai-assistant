
import {
  hashPassword,
  verifyPassword,
} from "./src/utils/password.js";

const testPassword = "Test-Password-123!";

const passwordHash = await hashPassword(testPassword);

console.log(
  "Hash generated:",
  passwordHash.startsWith("$2")
);

console.log(
  "Correct password:",
  await verifyPassword(testPassword, passwordHash)
);

console.log(
  "Wrong password:",
  await verifyPassword("Wrong-Password-123!", passwordHash)
);
