import test from "node:test";
import assert from "node:assert/strict";
import { createAITaskStructurePlanner } from "../../../../src/modules/task-collections/application/createAITaskStructurePlanner.js";

const collection = (name, description = "") => ({ name, description, visibility: "PRIVATE", domainKey: "personal" });
const collectionsReply = (...items) => JSON.stringify({
  collections: items.map((item) => ({
    ...item,
    categories: [{ name: "Must not be created" }],
    tasks: [{ title: "Must not be created" }],
  })),
});

function setup({
  settings = { enabled: true, actions: { generateStructure: true } },
  reply = collectionsReply(collection("Personal Life"), collection("Professional Work")),
  failNames = [],
  existing = [],
} = {}) {
  const calls = { audit: [], create: [], aiConfigs: [], list: [] };
  const planner = createAITaskStructurePlanner({
    mainAIService: {
      async generate(config) {
        calls.aiConfigs.push(config);
        await config.onProgress?.({ progress: 55, stage: "Generating collection catalog" });
        return { reply };
      },
    },
    collectionService: {
      async list(args) { calls.list.push(args); return { rows: args.page === 1 ? existing : [] }; },
      async create(args) {
        calls.create.push(args);
        if (failNames.includes(args.input.name)) {
          throw Object.assign(new Error("collection insert failed"), { code: "COLLECTION_INSERT_FAILED", statusCode: 503 });
        }
        return { id: 40 + calls.create.length, ...args.input };
      },
    },
    autonomySettingsRepository: {
      async getForUser(id) { assert.equal(id, 8); return settings; },
    },
    auditRepository: {
      async record(event) { calls.audit.push(event); },
    },
  });
  return { planner, calls };
}

test("generates all returned collections in one Main AI request and creates no hierarchy details", async () => {
  const { planner, calls } = setup();
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(result.executed, true);
  assert.equal(calls.aiConfigs.length, 1);
  assert.equal(calls.aiConfigs[0].maxOutputTokens, 8000);
  assert.equal(result.created.length, 2);
  assert.equal(calls.create.length, 2);
  assert.equal(calls.create[0].ownerUserId, 8);
  assert.equal(calls.create[0].input.source, "AI");
  assert.deepEqual(Object.keys(calls.create[0].input).sort(), ["description", "domainKey", "name", "source", "visibility"]);
  assert.deepEqual(calls.audit.map((item) => item.outcome), ["ATTEMPTED", "SUCCEEDED", "ATTEMPTED", "SUCCEEDED"]);
});

test("does not call Main AI when collection-generation autonomy is disabled", async () => {
  const { planner, calls } = setup({ settings: { enabled: false, actions: { generateStructure: true } } });
  await assert.rejects(
    planner.generate({ instruction: "Create collections", actor: { userId: 8 } }),
    (error) => error.code === "AI_STRUCTURE_AUTONOMY_DISABLED",
  );
  assert.equal(calls.aiConfigs.length, 0);
});

test("generates without a separate management RBAC permission when autonomy is enabled", async () => {
  const { planner, calls } = setup();
  await planner.generate({ instruction: "Create activity collections", actor: { userId: 8 } });
  assert.equal(calls.create[0].ownerUserId, 8);
});

test("returns clarification without creating records", async () => {
  const { planner, calls } = setup({ reply: JSON.stringify({ needsClarification: true, question: "Which activity area?" }) });
  const result = await planner.generate({ instruction: "Organize activities", actor: { userId: 8 } });
  assert.equal(result.needsClarification, true);
  assert.equal(calls.create.length, 0);
  assert.equal(calls.audit.length, 0);
});

test("records individual failures and continues creating the remaining collections", async () => {
  const { planner, calls } = setup({
    reply: collectionsReply(collection("Home"), collection("Work"), collection("Learning")),
    failNames: ["Work"],
  });
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(result.created.length, 2);
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].name, "Work");
  assert.deepEqual(calls.audit.map((item) => item.outcome), [
    "ATTEMPTED", "SUCCEEDED", "ATTEMPTED", "FAILED", "ATTEMPTED", "SUCCEEDED",
  ]);
});

test("skips existing and duplicate names in the AI response", async () => {
  const { planner, calls } = setup({
    existing: [{ name: "personal life" }],
    reply: collectionsReply(collection("Personal Life"), collection("Professional Work"), collection("Professional   Work")),
  });
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(calls.create.length, 1);
  assert.equal(calls.create[0].input.name, "Professional Work");
  assert.equal(result.skipped.length, 2);
});

test("accepts a direct array response and provider-neutral response text", async () => {
  const response = { text: JSON.stringify([collection("Finance"), collection("Health")]) };
  const calls = [];
  const planner = createAITaskStructurePlanner({
    mainAIService: { async generate() { return response; } },
    collectionService: {
      async list() { return { rows: [] }; },
      async create(args) { calls.push(args); return { id: calls.length, ...args.input }; },
    },
    autonomySettingsRepository: { async getForUser() { return { enabled: true, actions: { generateStructure: true } }; } },
    auditRepository: { async record() {} },
  });
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(result.created.length, 2);
  assert.equal(calls.length, 2);
});

test("extracts collection array JSON from preamble and fenced response", async () => {
  const reply = [
    "Here is the complete catalog:",
    "```json",
    collectionsReply(collection("Travel"), collection("Recreation")),
    "```",
  ].join("\n");
  const { planner } = setup({ reply });
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(result.created.length, 2);
});

test("retries once when Main AI returns malformed JSON", async () => {
  let aiCalls = 0;
  const created = [];
  const planner = createAITaskStructurePlanner({
    mainAIService: {
      async generate() {
        aiCalls += 1;
        return aiCalls === 1
          ? { reply: "I will create collections for you." }
          : { reply: collectionsReply(collection("Learning"), collection("Research")) };
      },
    },
    collectionService: {
      async list() { return { rows: [] }; },
      async create(args) { created.push(args); return { id: created.length, ...args.input }; },
    },
    autonomySettingsRepository: {
      async getForUser() { return { enabled: true, actions: { generateStructure: true } }; },
    },
    auditRepository: { async record() {} },
  });
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(aiCalls, 2);
  assert.equal(result.created.length, 2);
  assert.equal(created.length, 2);
});

test("rejects malformed or empty collection catalogs without writing", async () => {
  for (const reply of ["not JSON", JSON.stringify({ collections: [] }), JSON.stringify({ collections: [{ name: "x" }] })]) {
    const { planner, calls } = setup({ reply });
    await assert.rejects(planner.generate({ actor: { userId: 8 } }));
    assert.equal(calls.create.length, 0);
  }
});

test("rejects more than 100 generated collections before writing", async () => {
  const reply = JSON.stringify({ collections: Array.from({ length: 101 }, (_, index) => collection(`Collection ${index}`)) });
  const { planner, calls } = setup({ reply });
  await assert.rejects(
    planner.generate({ actor: { userId: 8 } }),
    (error) => error.code === "AI_COLLECTION_LIMIT_EXCEEDED",
  );
  assert.equal(calls.create.length, 0);
});

test("does not create anything when every suggested collection already exists", async () => {
  const { planner, calls } = setup({
    existing: [{ name: "Personal Life" }, { name: "Professional Work" }],
  });
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(result.created.length, 0);
  assert.equal(result.skipped.length, 2);
  assert.equal(calls.create.length, 0);
});

test("reports Task Collection generation progress and ignores telemetry errors", async () => {
  const { planner } = setup();
  const updates = [];
  const result = await planner.generate({
    actor: { userId: 8 },
    onProgress: async (update) => updates.push(update),
  });
  assert.equal(result.created.length, 2);
  assert.ok(updates.some((update) => update.stage === "Preparing Task Collections generation"));
  assert.ok(updates.some((update) => update.stage === "Generating collection catalog"));
  assert.ok(updates.some((update) => update.stage === "Saving Task Collections"));
  const resilient = setup().planner;
  const second = await resilient.generate({
    actor: { userId: 8 },
    onProgress: async () => { throw new Error("progress unavailable"); },
  });
  assert.equal(second.created.length, 2);
});

test("applies the requested domain to every generated collection", async () => {
  const { planner, calls } = setup();
  const result = await planner.generate({ actor: { userId: 8 }, domain: "professional" });
  assert.equal(result.created.length, 2);
  assert.ok(calls.create.every(item => item.input.domainKey === "professional"));
  assert.match(calls.aiConfigs[0].message, /professional domain/);
});

test("rejects an unsupported requested domain before calling Main AI", async () => {
  const { planner, calls } = setup();
  await assert.rejects(planner.generate({ actor: { userId: 8 }, domain: "finance" }), error => error.code === "COLLECTION_DOMAIN_INVALID");
  assert.equal(calls.aiConfigs.length, 0);
});

test("allows the same collection name in a different domain", async () => {
  const { planner, calls } = setup({
    existing: [{ name: "Learning", domain_key: "personal" }],
    reply: collectionsReply(collection("Learning")),
  });
  const result = await planner.generate({ actor: { userId: 8 }, domain: "professional" });
  assert.equal(result.created.length, 1);
  assert.equal(calls.create[0].input.domainKey, "professional");
});
