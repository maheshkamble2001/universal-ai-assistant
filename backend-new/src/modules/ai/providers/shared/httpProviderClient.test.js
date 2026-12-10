import test from "node:test";
import assert from "node:assert/strict";
import { createHttpProviderClient } from "./httpProviderClient.js";

test("HTTP provider client validates required configuration", () => {
  assert.throws(() => createHttpProviderClient({ providerId: "x", apiKey: "", baseUrl: "https://example.com" }));
});
test("HTTP provider client exposes safe methods without exposing credentials", () => {
  const client = createHttpProviderClient({ providerId: "test", apiKey: "secret", baseUrl: "https://example.com/v1" });
  assert.deepEqual(Object.keys(client).sort(), ["generate", "listModels"]);
});
