import test from "node:test";
import assert from "node:assert/strict";
import { createProviderRegistryIntelligenceSource } from "./createProviderRegistryIntelligenceSource.js";

test("collects provider and model metadata without exposing credentials", async () => {
  const source = createProviderRegistryIntelligenceSource({
    registry: {
      listProviders: () => [{
        id: "google-gemini",
        name: "Google Gemini",
        category: "cloud",
        websiteUrl: "https://ai.google.dev/",
        documentationUrl: "https://ai.google.dev/gemini-api/docs",
        configured: true,
        status: "CONFIGURED",
      }],
      listModels: () => [{
        providerId: "google-gemini",
        key: "gemini-example",
        name: "Gemini Example",
        modelId: "gemini-example",
        capability: "text",
        modality: ["text"],
        tier: "free",
        status: "AVAILABLE",
        configured: true,
      }],
    },
  });

  const records = await source.collect({});
  assert.equal(records.length, 2);
  assert.equal(records[0].key, "provider.metadata");
  assert.equal(records[1].key, "model.gemini-example");
  assert.equal(records[0].value.configured, true);
  assert.equal("apiKey" in records[0].value, false);
  assert.equal(records[1].sourceUrl, "https://ai.google.dev/gemini-api/docs");
});

test("supports provider-specific collection filters", async () => {
  const source = createProviderRegistryIntelligenceSource({
    registry: {
      listProviders: () => [
        { id: "google-gemini", documentationUrl: "https://ai.google.dev/docs" },
        { id: "groq", documentationUrl: "https://console.groq.com/docs" },
      ],
      listModels: ({ providerId }) => providerId ? [{ providerId, key: "model-a", name: "Model A", capability: "text" }] : [],
    },
  });
  const records = await source.collect({ providerId: "groq" });
  assert.equal(records.length, 2);
  assert.equal(records.every((item) => item.providerId === "groq"), true);
});
