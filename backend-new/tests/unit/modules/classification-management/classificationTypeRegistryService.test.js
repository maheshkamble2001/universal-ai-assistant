import test from "node:test";
import assert from "node:assert/strict";
import { createClassificationTypeRegistryService } from "../../../../src/modules/classification-management/application/classificationTypeRegistryService.js";

function repositoryMock() {
  const rows = [];
  const values = [];
  return {
    rows, values,
    list: async () => ({ count: rows.length, rows }),
    findByKey: async (key) => rows.find((row) => row.type_key === key) || null,
    findById: async (id) => rows.find((row) => String(row.id) === String(id)) || null,
    create: async (input) => { const row = { id: rows.length + 1, ...input }; rows.push(row); return row; },
    update: async (row, input) => Object.assign(row, input),
    listValues: async ({ typeKey }) => ({ count: values.filter((row) => row.type_key === typeKey).length, rows: values.filter((row) => row.type_key === typeKey) }),
    findValue: async ({ typeKey, id }) => values.find((row) => row.type_key === typeKey && String(row.id) === String(id)) || null,
    findParentValue: async ({ typeKey, id }) => values.find((row) => row.type_key === typeKey && String(row.id) === String(id)) || null,
    createValue: async ({ typeKey, values: input }) => { const row = { id: values.length + 1, type_key: typeKey, ...input }; values.push(row); return row; },
    updateValue: async ({ row, values: input }) => Object.assign(row, input),
  };
}

test("AI generation saves valid classification type definitions as drafts", async () => {
  const repository = repositoryMock();
  const mainAIService = { generate: async () => ({ reply: JSON.stringify({ types: [
    { display_name: "Knowledge Domain", type_key: "knowledge_domain", description: "A domain of knowledge.", dimension_name: "Capabilities", dimension_key: "CAPABILITIES", purpose: "Classify knowledge domains." },
    { display_name: "Competency", type_key: "competency", description: "A defined capability used to perform a specific activity effectively.", dimension_name: "Capabilities", dimension_key: "CAPABILITIES", purpose: "Classify competencies." },
  ] }) }) };
  const service = createClassificationTypeRegistryService({ repository, mainAIService });
  const result = await service.generate({ ownerUserId: 1, count: 2 });
  assert.equal(result.generatedCount, 2);
  assert.equal(result.savedCount, 2);
  assert.equal(repository.rows[0].status, "DRAFT");
  assert.equal(repository.rows[0].source, "AI");
  assert.equal(repository.rows[0].visibility_scope, "SYSTEM");
});

test("AI generation skips existing type keys and does not overwrite registry rows", async () => {
  const repository = repositoryMock();
  repository.rows.push({ id: 1, type_key: "programming_skill", status: "ACTIVE" });
  const mainAIService = { generate: async () => ({ reply: JSON.stringify({ types: [
    { display_name: "Programming Skill", type_key: "programming_skill", description: "A learned capability used to perform a task or activity effectively.", dimension_name: "Capabilities", dimension_key: "CAPABILITIES" },
    { display_name: "Certification", type_key: "certification", description: "A formal recognition of demonstrated knowledge or capability.", dimension_name: "Capabilities", dimension_key: "CAPABILITIES" },
  ] }) }) };
  const service = createClassificationTypeRegistryService({ repository, mainAIService });
  const result = await service.generate({ ownerUserId: 1 });
  assert.equal(result.savedCount, 1);
  assert.equal(result.skippedCount, 1);
  assert.equal(repository.rows[0].status, "ACTIVE");
});

test("malformed AI JSON fails without saving any type", async () => {
  const repository = repositoryMock();
  const service = createClassificationTypeRegistryService({ repository, mainAIService: { generate: async () => ({ reply: "not json" }) } });
  await assert.rejects(() => service.generate({ ownerUserId: 1 }), { code: "AI_INVALID_CLASSIFICATION_JSON", statusCode: 502 });
  assert.equal(repository.rows.length, 0);
});

test("registry-driven value creation requires an active registered type", async () => {
  const repository = repositoryMock();
  const service = createClassificationTypeRegistryService({ repository });
  await assert.rejects(() => service.createValue({ ownerUserId: 4, typeKey: "not_registered", input: { name: "Example" } }), { code: "CLASSIFICATION_TYPE_NOT_FOUND", statusCode: 404 });
  await service.create({ ownerUserId: 1, input: { display_name: "Work Mode", type_key: "work_mode", description: "A classification of the environment and arrangement in which work is performed.", dimension_name: "Work Context", dimension_key: "WORK_CONTEXT", status: "ACTIVE" } });
  const created = await service.createValue({ ownerUserId: 4, typeKey: "work_mode", input: { name: "Remote" } });
  assert.equal(created.type_key, "work_mode");
  assert.equal(created.owner_user_id, 4);
  assert.equal(created.source, "MANUAL");
  assert.equal(created.attributes_json.domainKey, "professional");
});

test("manual classification records preserve an explicitly selected valid domain", async () => {
  const repository = repositoryMock();
  const service = createClassificationTypeRegistryService({ repository });
  await service.create({ ownerUserId: 1, input: { display_name: "Work Mode", type_key: "work_mode", description: "A classification of the environment and arrangement in which work is performed.", dimension_name: "Work Context", dimension_key: "WORK_CONTEXT", status: "ACTIVE" } });
  const created = await service.createValue({ ownerUserId: 4, typeKey: "work_mode", input: { name: "Personal Remote", domainKey: "personal" } });
  assert.equal(created.attributes_json.domainKey, "personal");
});

test("AI data generation saves personal records under the selected active type", async () => {
  const repository = repositoryMock();
  const service = createClassificationTypeRegistryService({
    repository,
    mainAIService: { generate: async () => ({ reply: JSON.stringify({ records: [
      { name: "JavaScript", code: "JS", description: "A programming language." },
      { name: "TypeScript", code: "TS", description: "A typed JavaScript language." },
    ] }) }) },
  });
  await service.create({ ownerUserId: 1, input: {
    display_name: "Programming Skill", type_key: "programming_skill", description: "A learned capability used to perform a task or activity effectively.", dimension_name: "Capabilities", dimension_key: "CAPABILITIES", status: "ACTIVE",
  } });
  const result = await service.generateValues({ ownerUserId: 7, typeKey: "programming_skill", count: 2 });
  assert.equal(result.generatedCount, 2);
  assert.equal(result.savedCount, 2);
  assert.equal(repository.values[0].type_key, "programming_skill");
  assert.equal(repository.values[0].owner_user_id, 7);
  assert.equal(repository.values[0].source, "AI");
});

test("registry archive is a soft delete and preserves the definition", async () => {
  const repository = repositoryMock();
  const service = createClassificationTypeRegistryService({ repository });
  const created = await service.create({ ownerUserId: 1, input: {
    display_name: "Work Arrangement", type_key: "work_arrangement",
    description: "A structured classification of how people arrange and perform work.",
    dimension_name: "Work Context", dimension_key: "WORK_CONTEXT",
  } });
  const archived = await service.archive({ ownerUserId: 1, id: created.id });
  assert.equal(archived.status, "ARCHIVED");
  assert.ok(archived.archived_at instanceof Date);
  assert.equal(repository.rows.length, 1);
});

test("AI generation extracts JSON wrapped in markdown or explanatory text", async () => {
  const repository = repositoryMock();
  const response = {
    reply: 'Here is the catalogue:\n```json\n{"types":[{"display_name":"Work Pattern","type_key":"work_pattern","description":"A recurring work pattern.","dimension_name":"Work Nature","dimension_key":"WORK_NATURE","purpose":"Classify recurring work."}]}\n```',
  };
  const service = createClassificationTypeRegistryService({ repository, mainAIService: { generate: async () => response } });
  const result = await service.generate({ ownerUserId: 1, count: 1 });
  assert.equal(result.savedCount, 1);
  assert.equal(repository.rows[0].type_key, "work_pattern");
});

test("AI generation retries once to repair malformed JSON before saving", async () => {
  const repository = repositoryMock();
  let calls = 0;
  const mainAIService = { generate: async () => {
    calls += 1;
    if (calls === 1) return { reply: "This is not JSON." };
    return { text: '{"types":[{"display_name":"Work Setting","type_key":"work_setting","description":"A classification of the physical or digital environment where work happens.","dimension_name":"Work Context","dimension_key":"WORK_CONTEXT","purpose":"Classify work settings."}]}' };
  } };
  const service = createClassificationTypeRegistryService({ repository, mainAIService });
  const result = await service.generate({ ownerUserId: 1, count: 1 });
  assert.equal(calls, 2);
  assert.equal(result.savedCount, 1);
  assert.equal(repository.rows[0].type_key, "work_setting");
});

test("reports Classification Type generation stages and tolerates progress callback failures", async () => {
  const repository = repositoryMock();
  const mainAIService = {
    generate: async (args) => {
      await args.onProgress?.({ progress: 58, stage: "Generating Classification Types" });
      return { reply: JSON.stringify({ types: [
        { display_name: "Work Pattern", type_key: "work_pattern", description: "A recurring work pattern.", dimension_name: "Work Nature", dimension_key: "WORK_NATURE", purpose: "Classify recurring work." },
      ] }) };
    },
  };
  const service = createClassificationTypeRegistryService({ repository, mainAIService });
  const updates = [];
  const result = await service.generate({
    ownerUserId: 1,
    count: 1,
    onProgress: async (update) => updates.push(update),
  });
  assert.equal(result.savedCount, 1);
  assert.ok(updates.some((update) => update.stage === "Preparing Classification Types generation"));
  assert.ok(updates.some((update) => update.stage === "Generating Classification Types"));

  const resilient = createClassificationTypeRegistryService({
    repository: repositoryMock(),
    mainAIService: { generate: async (args) => {
      await args.onProgress?.({ progress: 50, stage: "Generating" });
      return { reply: JSON.stringify({ types: [
        { display_name: "Work Pattern", type_key: "work_pattern", description: "A recurring work pattern.", dimension_name: "Work Nature", dimension_key: "WORK_NATURE", purpose: "Classify recurring work." },
      ] }) };
    } },
  });
  const resilientResult = await resilient.generate({
    ownerUserId: 1,
    count: 1,
    onProgress: async () => { throw new Error("progress unavailable"); },
  });
  assert.equal(resilientResult.savedCount, 1);
});

test("reports classification record generation progress", async () => {
  const repository = repositoryMock();
  await repository.create({
    owner_user_id: 1,
    display_name: "Skill",
    type_key: "programming_skill",
    dimension_name: "Capabilities",
    dimension_key: "CAPABILITIES",
    status: "ACTIVE",
  });
  const mainAIService = {
    generate: async (args) => {
      await args.onProgress?.({ progress: 52, stage: "Generating classification records" });
      return { reply: JSON.stringify({ records: [
        { name: "JavaScript", code: "JS", description: "A programming language." },
      ] }) };
    },
  };
  const service = createClassificationTypeRegistryService({ repository, mainAIService });
  const updates = [];
  const result = await service.generateValues({
    ownerUserId: 7,
    typeKey: "programming_skill",
    count: 1,
    onProgress: async (update) => updates.push(update),
  });
  assert.equal(result.savedCount, 1);
  assert.ok(updates.some((update) => update.stage === "Validating classification type"));
  assert.ok(updates.some((update) => update.stage === "Generating classification records"));
});


test("AI generation maps singular Management keys to legacy record tables and saves through the legacy repository", async () => {
  const repository = repositoryMock();
  const saved = [];
  const managementRepository = {
    findByKey: async (key) => key === "profession"
      ? { management_key: "profession", display_name: "Profession", definition: "Reusable human professions.", purpose: "Classify a person's profession.", status: "DRAFT" }
      : null,
  };
  const legacyService = {
    list: async ({ type }) => {
      assert.equal(type, "professions");
      return { rows: [{ name: "Software Developer" }] };
    },
    createGenerated: async ({ type, input, ownerUserId }) => {
      assert.equal(type, "professions");
      const row = { id: saved.length + 1, type, ...input, owner_user_id: ownerUserId, source: "AI" };
      saved.push(row);
      return row;
    },
  };
  const service = createClassificationTypeRegistryService({
    repository,
    managementRepository,
    legacyService,
    mainAIService: { generate: async () => ({ reply: JSON.stringify({ records: [
      { name: "Software Developer", description: "Builds and maintains software." },
      { name: "Registered Nurse", description: "Provides professional nursing care." },
    ] }) }) },
  });
  const result = await service.generateValues({ ownerUserId: 9, typeKey: "profession", count: 2 });
  assert.equal(result.savedCount, 1);
  assert.equal(result.skippedCount, 1);
  assert.equal(saved[0].name, "Registered Nurse");
  assert.equal(saved[0].owner_user_id, 9);
  assert.equal(saved[0].source, "AI");
});

test("AI-generated records link only to validated existing records in other Management tables", async () => {
  const links = [];
  const legacyService = {
    list: async () => ({ rows: [] }),
    createGenerated: async ({ type, input }) => ({ id: 41, type, ...input }),
    findGeneratedRelationshipTarget: async ({ type, name }) =>
      type === "industries" && name === "Healthcare" ? { id: 92, name } : null,
    createGeneratedRelationship: async (input) => { links.push(input); return { created: true }; },
  };
  const service = createClassificationTypeRegistryService({
    repository: repositoryMock(),
    managementRepository: { findByKey: async () => ({ management_key: "profession", display_name: "Profession", definition: "Professional occupations.", purpose: "Classify professions." }) },
    legacyService,
    mainAIService: { generate: async () => ({ reply: JSON.stringify({ records: [{
      name: "Registered Nurse",
      description: "Provides professional nursing care.",
      relationships: [
        { targetManagementKey: "industry", targetName: "Healthcare", relationshipType: "works_in" },
        { targetManagementKey: "industry", targetName: "Unknown Sector", relationshipType: "works_in" },
        { targetManagementKey: "unknown", targetName: "Healthcare", relationshipType: "works_in" },
      ],
    }] }) }) },
  });
  const result = await service.generateValues({ ownerUserId: 9, typeKey: "profession", count: 1 });
  assert.equal(result.savedCount, 1);
  assert.equal(result.relationshipCreatedCount, 1);
  assert.equal(links.length, 1);
  assert.deepEqual(links[0], {
    sourceType: "professions", sourceId: 41, targetType: "industries", targetId: 92,
    relationshipType: "works_in", ownerUserId: 9,
  });
  assert.equal(result.skippedCount, 2);
});

test("AI generation rejects malformed parent selection before calling AI", async () => {
  let aiCalls = 0;
  const service = createClassificationTypeRegistryService({
    repository: repositoryMock(),
    managementRepository: { findByKey: async () => ({ management_key: "profession", display_name: "Profession", status: "DRAFT" }) },
    legacyService: { list: async () => ({ rows: [], count: 0 }), createGenerated: async () => ({}) },
    mainAIService: { generate: async () => { aiCalls += 1; return { reply: "{}" }; } },
  });
  await assert.rejects(() => service.generateValues({ ownerUserId: 9, typeKey: "profession", parentId: "invalid" }), { code: "CLASSIFICATION_PARENT_INVALID" });
  assert.equal(aiCalls, 0);
});

test("AI generation passes the selected parent to legacy Management record creation", async () => {
  const calls = [];
  const service = createClassificationTypeRegistryService({
    repository: repositoryMock(),
    managementRepository: { findByKey: async () => ({ management_key: "profession", display_name: "Profession", status: "DRAFT" }) },
    legacyService: {
      list: async () => ({ rows: [], count: 0 }),
      createGenerated: async (args) => { calls.push(args); return { id: calls.length, ...args.input }; },
    },
    mainAIService: { generate: async () => ({ reply: JSON.stringify({ records: [{ name: "Registered Nurse", description: "Provides nursing care." }] }) }) },
  });
  const result = await service.generateValues({ ownerUserId: 9, typeKey: "profession", count: 1, parentId: 42 });
  assert.equal(result.savedCount, 1);
  assert.equal(calls[0].input.parentId, 42);
});

test("AI generation accepts draft legacy Management Collections without activation", async () => {
  const repository = repositoryMock();
  const saved = [];
  const service = createClassificationTypeRegistryService({
    repository,
    managementRepository: { findByKey: async (key) => key === "role" ? { management_key: "role", display_name: "Role", status: "DRAFT" } : null },
    legacyService: {
      list: async ({ type }) => { assert.equal(type, "roles"); return { rows: [] }; },
      createGenerated: async ({ type, input }) => { const row = { id: saved.length + 1, type, ...input }; saved.push(row); return row; },
    },
    mainAIService: { generate: async () => ({ reply: JSON.stringify({ records: [
      { name: "Team Lead", description: "Coordinates the work of a team." },
    ] }) }) },
  });
  const result = await service.generateValues({ ownerUserId: 9, typeKey: "role", count: 1 });
  assert.equal(result.savedCount, 1);
  assert.equal(saved[0].type, "roles");
});

test("all 20 independent Management keys resolve to their existing legacy record tables", async () => {
  const mappings = {
    profession: "professions", role: "roles", designation: "designations", skill: "skills", expertise: "expertise",
    category: "categories", responsibility: "responsibilities", department: "departments", business: "businesses",
    industry: "industries", requirement: "requirements", goal: "goals", objective: "objectives", project: "projects",
    client: "clients", process: "processes", workflow: "workflows", location: "locations", resource: "resources", tool: "tools",
  };
  const resolved = [];
  const prompts = [];
  const service = createClassificationTypeRegistryService({
    repository: repositoryMock(),
    managementRepository: { findByKey: async (key) => ({ management_key: key, display_name: key, status: "DRAFT" }) },
    legacyService: {
      list: async ({ type }) => { resolved.push(type); return { rows: [] }; },
      createGenerated: async ({ type, input }) => ({ type, ...input }),
    },
    mainAIService: { generate: async ({ message }) => { prompts.push(message); return { reply: JSON.stringify({ records: [{ name: "Example Record", description: "A reusable classification record." }] }) }; } },
  });
  for (const [managementKey, legacyType] of Object.entries(mappings)) {
    await service.generateValues({ ownerUserId: 3, typeKey: managementKey, count: 1 });
    assert.equal(resolved.at(-1), legacyType, `Incorrect legacy table mapping for ${managementKey}`);
    assert.match(prompts.at(-1), /Management-specific quality rules:/);
    assert.match(prompts.at(-1), /selected Management definition|recognized occupations|responsibilities or functions|formal job titles|demonstrable abilities|specialist knowledge|groupings for organizing work|accountable duties|organizational functions|business models|economic sectors|acceptance requirements|desired outcomes|actionable outcomes|project types|stakeholder categories|repeatable methods|coordinated flows|physical or virtual location|resource classes|required to perform work|tools, equipment/);
  }
  assert.equal(resolved.length, 20);
  assert.equal(prompts.length, 20);
});


test("returns a clear missing-Management error before calling AI or writing records", async () => {
  const aiCalls = [];
  const writes = [];
  const service = createClassificationTypeRegistryService({
    repository: repositoryMock(),
    managementRepository: { findByKey: async () => null },
    legacyService: {
      list: async () => { throw new Error("must not list records"); },
      createGenerated: async (input) => { writes.push(input); },
    },
    mainAIService: { generate: async (input) => { aiCalls.push(input); return { reply: '{"records":[{"name":"Example","description":"A reusable classification record."}]}' }; } },
  });
  await assert.rejects(
    () => service.generateValues({ ownerUserId: 7, typeKey: "profession", count: 1 }),
    { code: "CLASSIFICATION_TYPE_NOT_FOUND", statusCode: 404, message: "Classification Management was not found." },
  );
  assert.equal(aiCalls.length, 0);
  assert.equal(writes.length, 0);
});

test("legacy plural record route keys resolve the same Management registry entry", async () => {
  let lookedUpKey = null;
  let savedType = null;
  const service = createClassificationTypeRegistryService({
    repository: repositoryMock(),
    managementRepository: { findByKey: async (key) => { lookedUpKey = key; return { management_key: "profession", display_name: "Profession", status: "ARCHIVED" }; } },
    legacyService: {
      list: async ({ type }) => ({ rows: [] }),
      createGenerated: async ({ type, input }) => { savedType = type; return { type, ...input }; },
    },
    mainAIService: { generate: async () => ({ reply: '{"records":[{"name":"Architect","description":"Designs buildings and spaces."}]}' }) },
  });
  const result = await service.generateValues({ ownerUserId: 7, typeKey: "professions", count: 1 });
  assert.equal(lookedUpKey, "profession");
  assert.equal(savedType, "professions");
  assert.equal(result.savedCount, 1);
});
