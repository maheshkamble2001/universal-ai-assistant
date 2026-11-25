import test from "node:test";
import assert from "node:assert/strict";

import {
  AI_PROVIDER_CATALOGUE,
  AI_PROVIDER_CATALOGUE_VERSION,
  getAIProviderCatalogueEntry,
} from "./aiProviderCatalogue.js";

test("AI provider catalogue contains 50 unique discovery entries", () => {
  assert.equal(AI_PROVIDER_CATALOGUE_VERSION, "1.0.0");
  assert.equal(AI_PROVIDER_CATALOGUE.length, 50);

  const slugs = AI_PROVIDER_CATALOGUE.map((provider) => provider.slug);
  assert.equal(new Set(slugs).size, slugs.length);

  for (const provider of AI_PROVIDER_CATALOGUE) {
    assert.ok(provider.name);
    assert.ok(provider.category);
    assert.ok(provider.providerKind);
    assert.ok(Array.isArray(provider.capabilities));
    assert.ok(Array.isArray(provider.aliases));
  }
});

test("catalogue lookup returns a provider by stable slug", () => {
  assert.equal(getAIProviderCatalogueEntry("google-gemini")?.name, "Google Gemini");
  assert.equal(getAIProviderCatalogueEntry("openai")?.name, "OpenAI");
  assert.equal(getAIProviderCatalogueEntry("unknown-provider"), null);
});
