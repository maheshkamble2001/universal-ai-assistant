import test from "node:test";
import assert from "node:assert/strict";
import { createManagedRuntimeModelMapping } from "./createManagedRuntimeModelMapping.js";

function fixture() {
  const providers = [
    { id: 1, slug: "openai", name: "OpenAI", is_enabled: 1 },
    { id: 2, slug: "custom-cloud", name: "Custom Cloud", is_enabled: 1 },
    { id: 3, slug: "anthropic", name: "Anthropic", is_enabled: 0 },
  ];
  const models = [
    { id: 11, provider_id: 1, model_key: "gpt-4.1-mini", display_name: "GPT Mini", is_enabled: 1, last_test_status: "passed" },
    { id: 12, provider_id: 1, model_key: "unknown-model", display_name: "Unknown", is_enabled: 1, last_test_status: "passed" },
    { id: 13, provider_id: 2, model_key: "custom-v1", display_name: "Custom", is_enabled: 1, last_test_status: "passed" },
    { id: 14, provider_id: 3, model_key: "claude-haiku-5-5", display_name: "Claude", is_enabled: 1, last_test_status: "passed" },
    { id: 15, provider_id: 1, model_key: "gpt-4.1-mini", display_name: "Disabled", is_enabled: 0, last_test_status: "passed" },
    { id: 16, provider_id: 1, model_key: "gpt-4.1-mini", display_name: "Untested", is_enabled: 1, last_test_status: "unknown" },
  ];
  const runtimeRegistry = {
    listProviders: () => [{ id: "openai", name: "OpenAI", category: "cloud", configured: true }, { id: "anthropic", name: "Anthropic", category: "cloud", configured: false }, { id: "new-provider", name: "New Provider", category: "cloud", configured: false }],
    listModels: () => [
      { providerId: "openai", key: "gpt-4.1-mini", modelId: "gpt-4.1-mini", capability: "chat-completion", status: "CATALOGUED" },
      { providerId: "anthropic", key: "claude-haiku-5-5", modelId: "claude-haiku-5-5", capability: "chat-completion", status: "CATALOGUED" },
    ],
  };
  const service = createManagedRuntimeModelMapping({
    models: {
      AIProvider: { findAll: async () => providers },
      AIModel: { findAll: async () => models },
    },
    runtimeRegistry,
  });
  return { service, models };
}

test("maps exact managed provider/model keys to runtime adapters and diagnoses mismatches", async () => {
  const { service } = fixture();
  const summary = await service.getSummary();
  assert.equal(summary.totals.total, 6);
  assert.equal(summary.totals.eligible, 1);
  assert.equal(summary.totals.runtimeAdapters, 3);
  assert.equal(summary.totals.adaptersWithoutManagedProvider, 1);
  assert.deepEqual(summary.runtimeAdapters.find((item) => item.id === "openai"), {
    id: "openai",
    name: "OpenAI",
    category: "cloud",
    configured: true,
    managed: true,
    managedProviderId: 1,
    modelCount: 1,
    capabilities: ["chat-completion"],
  });
  assert.equal(summary.runtimeAdapters.find((item) => item.id === "new-provider").managed, false);
  assert.equal(summary.runtimeAdapters.find((item) => item.id === "new-provider").modelCount, 0);
  assert.equal(summary.mappings.find((item) => item.modelId === 11).status, "ELIGIBLE");
  assert.equal(summary.mappings.find((item) => item.modelId === 12).status, "RUNTIME_MODEL_MISSING");
  assert.equal(summary.mappings.find((item) => item.modelId === 13).status, "RUNTIME_ADAPTER_MISSING");
  assert.equal(summary.mappings.find((item) => item.modelId === 14).status, "PROVIDER_DISABLED");
  assert.equal(summary.mappings.find((item) => item.modelId === 15).status, "MODEL_DISABLED");
  assert.equal(summary.mappings.find((item) => item.modelId === 16).status, "MODEL_NOT_TESTED");
});

test("returns only enabled, tested models with a matching runtime adapter", async () => {
  const { service } = fixture();
  assert.deepEqual(await service.resolveEligibleModels(), [
    { providerId: "openai", modelKey: "gpt-4.1-mini" },
  ]);
});

test("fails fast when the managed database or runtime registry is missing", () => {
  assert.throws(() => createManagedRuntimeModelMapping({}), /required/);
});

test("blocks Main AI eligibility when managed capability or modality conflicts with runtime metadata", async () => {
  const { service, models } = fixture();
  models[0].configuration_json = JSON.stringify({ runtime: { capability: "embedding", modality: ["image"] } });
  const summary = await service.getSummary();
  const mapping = summary.mappings.find((item) => item.modelId === 11);
  assert.equal(mapping.status, "CAPABILITY_MISMATCH");
  assert.equal(mapping.capabilityCompatible, false);
  assert.deepEqual(await service.resolveEligibleModels(), []);
});
