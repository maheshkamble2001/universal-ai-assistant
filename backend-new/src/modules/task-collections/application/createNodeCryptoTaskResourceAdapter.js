import { createHash, randomUUID } from "node:crypto";

function fail(message, code = "NODE_CRYPTO_INPUT_INVALID") {
  throw Object.assign(new Error(message), { code });
}

/** Safe, bounded operations from Node's built-in crypto library. */
export function createNodeCryptoTaskResourceAdapter() {
  return Object.freeze({
    resourceType: "LIBRARY",
    resourceKey: "node-crypto",
    capabilities: Object.freeze(["HASH_SHA256", "GENERATE_UUID"]),
    async execute({ operation, input = {} } = {}) {
      const action = String(operation || "").trim().toUpperCase();
      if (action === "HASH_SHA256") {
        if (typeof input.value !== "string" || input.value.length > 10_000) fail("value must be a string of at most 10000 characters.");
        return { algorithm: "sha256", digest: createHash("sha256").update(input.value, "utf8").digest("hex") };
      }
      if (action === "GENERATE_UUID") return { uuid: randomUUID() };
      fail("This Node crypto operation is not supported.", "LIBRARY_OPERATION_NOT_ALLOWED");
    },
  });
}
