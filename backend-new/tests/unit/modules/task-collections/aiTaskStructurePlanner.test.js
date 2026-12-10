import test from "node:test";
import assert from "node:assert/strict";
import { createAITaskStructurePlanner } from "../../../../src/modules/task-collections/application/createAITaskStructurePlanner.js";

const collectionReply = JSON.stringify({
  name: "Software Development",
  description: "Organize software development work",
  visibility: "PRIVATE",
  categories: [{ name: "Must not be created" }],
  tasks: [{ title: "Must not be created" }],
});

function setup({ settings = { enabled: true, actions: { generateStructure: true } }, reply = collectionReply, failCreate = false, existing = [] } = {}) {
  const calls = { audit: [], create: [], aiConfig: null };
  const planner = createAITaskStructurePlanner({
    mainAIService: {
      async generate(config) {
        calls.aiConfig = config;
        return { reply };
      },
    },
    collectionService: {
      async list() { return { rows: existing }; },
      async create(args) {
        calls.create.push(args);
        if (failCreate) throw Object.assign(new Error("collection insert failed"), { code: "COLLECTION_INSERT_FAILED", statusCode: 503 });
        return { id: 44, ...args.input };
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

test("generates only one collection and ignores hierarchy-shaped AI output", async () => {
  const { planner, calls } = setup();
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(result.executed, true);
  assert.equal(calls.aiConfig.maxOutputTokens, 1000);
  assert.equal(result.collection.id, 44);
  assert.equal(calls.create.length, 1);
  assert.equal(calls.create[0].ownerUserId, 8);
  assert.equal(calls.create[0].input.source, "AI");
  assert.equal(calls.create[0].input.name, "Software Development");
  assert.deepEqual(Object.keys(calls.create[0].input).sort(), ["description", "name", "source", "visibility"]);
  assert.deepEqual(calls.audit.map((item) => item.outcome), ["ATTEMPTED", "SUCCEEDED"]);
  assert.equal(calls.audit[0].collectionId, null);
});

test("does not call Main AI when collection-generation autonomy is disabled", async () => {
  const { planner, calls } = setup({ settings: { enabled: false, actions: { generateStructure: true } } });
  await assert.rejects(
    planner.generate({ instruction: "Create a collection", actor: { userId: 8 } }),
    (error) => error.code === "AI_STRUCTURE_AUTONOMY_DISABLED",
  );
  assert.equal(calls.aiConfig, null);
});

test("generates without a separate management RBAC permission when autonomy is enabled", async () => {
  const { planner, calls } = setup();
  await planner.generate({ instruction: "Create a collection", actor: { userId: 8 } });
  assert.equal(calls.create[0].ownerUserId, 8);
});

test("returns clarification without creating records", async () => {
  const { planner, calls } = setup({ reply: JSON.stringify({ needsClarification: true, question: "Which work area?" }) });
  const result = await planner.generate({ instruction: "Organize my work", actor: { userId: 8 } });
  assert.equal(result.needsClarification, true);
  assert.equal(calls.create.length, 0);
  assert.equal(calls.audit.length, 0);
});

test("records failure when collection creation fails", async () => {
  const { planner, calls } = setup({ failCreate: true });
  await assert.rejects(
    planner.generate({ instruction: "Create a development collection", actor: { userId: 8 } }),
    (error) => error.code === "COLLECTION_INSERT_FAILED",
  );
  assert.deepEqual(calls.audit.map((item) => item.outcome), ["ATTEMPTED", "FAILED"]);
});

test("rejects a duplicate collection name before writing", async () => {
  const { planner, calls } = setup({ existing: [{ name: "software development" }] });
  await assert.rejects(
    planner.generate({ instruction: "Create a development collection", actor: { userId: 8 } }),
    (error) => error.code === "AI_COLLECTION_DUPLICATE",
  );
  assert.equal(calls.create.length, 0);
});

test("accepts provider-neutral Main AI response text and fenced JSON", async () => {
  const fenced = [
    "```json",
    JSON.stringify({ name: "Personal Finance", description: "Organize budgets and financial routines", visibility: "PRIVATE" }),
    "```",
  ].join("\n");
  const result = await setupWithResponse({ text: fenced });
  assert.equal(result.result.executed, true);
  assert.equal(result.calls.create[0].input.name, "Personal Finance");
});

test("extracts JSON when Main AI adds a short preamble", async () => {
  const { planner, calls } = setup({
    reply: 'Here is the collection:\n{"name":"Home Routines","description":"Manage recurring household activities","visibility":"PRIVATE"}\nI created only the collection.',
  });
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(result.collection.name, "Home Routines");
  assert.equal(calls.create.length, 1);
});

test("accepts text blocks returned in a content array", async () => {
  const { planner, calls } = setup({ reply: [{ type: "text", text: collectionReply }] });
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(result.collection.name, "Software Development");
  assert.equal(calls.create.length, 1);
});

test("returns a safe malformed-response error for invalid JSON", async () => {
  const { planner } = setup({ reply: 'I cannot produce JSON right now.' });
  await assert.rejects(
    planner.generate({ actor: { userId: 8 } }),
    (error) => error.code === "AI_COLLECTION_MALFORMED" && error.statusCode === 502 && !error.message.includes("I cannot"),
  );
});

function setupWithResponse(response) {
  const calls = { create: [] };
  const planner = createAITaskStructurePlanner({
    mainAIService: { async generate() { return response; } },
    collectionService: {
      async list() { return { rows: [] }; },
      async create(args) { calls.create.push(args); return { id: 45, ...args.input }; },
    },
    autonomySettingsRepository: { async getForUser() { return { enabled: true, actions: { generateStructure: true } }; } },
    auditRepository: { async record() {} },
  });
  return planner.generate({ actor: { userId: 8 } }).then((result) => ({ result, calls }));
}

test("retries once when Main AI returns malformed JSON", async () => {
  let aiCalls = 0;
  const created = [];
  const planner = createAITaskStructurePlanner({
    mainAIService: {
      async generate() {
        aiCalls += 1;
        return aiCalls === 1
          ? { reply: "I will create a collection for you." }
          : { reply: JSON.stringify({ name: "Learning Plan", description: "Organize learning activities", visibility: "PRIVATE" }) };
      },
    },
    collectionService: {
      async list() { return { rows: [] }; },
      async create(args) { created.push(args); return { id: 46, ...args.input }; },
    },
    autonomySettingsRepository: {
      async getForUser() { return { enabled: true, actions: { generateStructure: true } }; },
    },
    auditRepository: { async record() {} },
  });

  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(aiCalls, 2);
  assert.equal(result.collection.name, "Learning Plan");
  assert.equal(created.length, 1);
});
