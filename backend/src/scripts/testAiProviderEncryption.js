
import {
  encryptApiKey,
  decryptApiKey,
} from "../utils/aiProviderEncryption.js";

try {
  const sampleApiKey = "test-api-key-not-a-real-secret";

  const encrypted = encryptApiKey(sampleApiKey);

  const decrypted = decryptApiKey({
    encryptedApiKey: encrypted.encryptedApiKey,
    iv: encrypted.iv,
    authTag: encrypted.authTag,
  });

  if (decrypted !== sampleApiKey) {
    throw new Error("Encryption verification failed.");
  }

  console.log("Encryption test passed.");
  console.log("Encrypted value generated successfully.");
  console.log("Decryption verification passed.");
  console.log("The test API key was not printed.");
} catch (error) {
  console.error("Encryption test failed:", error.message);
  process.exitCode = 1;
}
