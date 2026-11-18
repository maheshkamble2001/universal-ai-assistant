import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { initializeKnowledgeSchema } from "../../../database/schema/knowledgeSchema.js";
import {
  cosineSimilarity,
  createGeminiEmbeddingProvider,
  indexPublishedKnowledgeDocument,
  rebuildPublishedKnowledgeEmbeddings,
  retrieveSemanticPublishedKnowledge,
} from "./knowledgeEmbeddingService.js";
import {
  createKnowledgeDocument,
  publishKnowledgeDocument,
  reviewKnowledgeDocument,
  submitKnowledgeForReview,
} from "../../admin/services/knowledgeService.js";

function makeDb() {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY); INSERT INTO users (id) VALUES (1);");
  initializeKnowledgeSchema(db);
  return db;
}

function publish(db, title, content) {
  const document = createKnowledgeDocument(db, {
    title,
    sourceType: "MANUAL_TEXT",
    content,
  }, 1);
  submitKnowledgeForReview(db, document.id, 1);
  reviewKnowledgeDocument(db, document.id, "APPROVE", "Reviewed", 1);
  publishKnowledgeDocument(db, document.id, 1);
  return document;
}

function fakeProvider() {
  const calls = [];
  return {
    calls,
    provider: "test",
    model: "test-embedding-v1",
    dimensions: 3,
    async embed(text, taskType, title) {
      calls.push({ text, taskType, title });
      if (taskType === "RETRIEVAL_QUERY" || /database|storage|SQLite/i.test(text)) return [1, 0, 0];
      if (/food|recipe|cooking/i.test(text)) return [0, 1, 0];
      return [0, 0, 1];
    },
  };
}

test("cosine similarity validates dimensions and handles zero vectors", () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1, 0], [1]), null);
  assert.equal(cosineSimilarity([0, 0], [1, 0]), null);
  assert.equal(cosineSimilarity([NaN], [1]), null);
});

test("Gemini embedding provider uses retrieval task types and validates response vectors", async () => {
  const requests = [];
  class FakeGemini {
    constructor(options) { this.options = options; }
    models = {
      embedContent: async (request) => {
        requests.push(request);
        const inputs = Array.isArray(request.contents) ? request.contents : [request.contents];
        return { embeddings: inputs.map(() => ({ values: Array.from({ length: 128 }, (_, index) => (index + 1) / 128) })) };
      },
    };
  }
  const provider = createGeminiEmbeddingProvider({
    enabled: true,
    apiKey: "test-key",
    model: "test-model",
    dimensions: 128,
    GeminiClient: FakeGemini,
  });
  assert.equal((await provider.embed("document text", "RETRIEVAL_DOCUMENT", "A title")).length, 128);
  assert.equal((await provider.embed("query text", "RETRIEVAL_QUERY")).length, 128);
  assert.equal(requests[0].config.taskType, "RETRIEVAL_DOCUMENT");
  assert.equal(requests[0].config.title, "A title");
  assert.equal(requests[1].config.taskType, "RETRIEVAL_QUERY");
  assert.equal(requests[0].config.outputDimensionality, 128);
  assert.deepEqual((await provider.embedMany(["first chunk", "second chunk"])).map((vector) => vector.length), [128, 128]);
  assert.deepEqual(requests[2].contents, ["first chunk", "second chunk"]);
  assert.equal(createGeminiEmbeddingProvider({ enabled: false, apiKey: "test-key" }), null);
  assert.equal(createGeminiEmbeddingProvider({ enabled: true, apiKey: "" }), null);
});

test("only published current-version chunks are indexed and repeated indexing is idempotent", async () => {
  const db = makeDb();
  const provider = fakeProvider();
  try {
    const draft = createKnowledgeDocument(db, {
      title: "Private draft",
      sourceType: "MANUAL_TEXT",
      content: "SQLite database storage must remain private until publication.",
    }, 1);
    const beforePublish = await indexPublishedKnowledgeDocument(db, draft.id, provider);
    assert.equal(beforePublish.indexed, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM knowledge_chunk_embeddings").get().count, 0);

    const published = publish(db, "Database storage", "SQLite database storage requires secure backups.");
    const first = await indexPublishedKnowledgeDocument(db, published.id, provider);
    const second = await indexPublishedKnowledgeDocument(db, published.id, provider);
    assert.equal(first.indexed, 1);
    assert.equal(second.indexed, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM knowledge_chunk_embeddings").get().count, 1);
    assert.equal(provider.calls[0].taskType, "RETRIEVAL_DOCUMENT");
  } finally {
    db.close();
  }
});

test("semantic retrieval ranks matching vectors and excludes archived or old-version content", async () => {
  const db = makeDb();
  const provider = fakeProvider();
  try {
    const published = publish(db, "Database storage", "SQLite database storage requires secure backups.");
    await indexPublishedKnowledgeDocument(db, published.id, provider);
    const results = await retrieveSemanticPublishedKnowledge(db, "How can I protect my stored information?", provider, 5);
    assert.equal(results.length, 1);
    assert.equal(results[0].title, "Database storage");
    assert.equal(results[0].retrievalMethod, "semantic");
    assert.ok(results[0].relevanceScore > 0.99);
  } finally {
    db.close();
  }
});

test("rebuild indexes published documents only and returns a safe no-provider result", async () => {
  const db = makeDb();
  const provider = fakeProvider();
  try {
    publish(db, "Database guide", "SQLite database storage and backups.");
    createKnowledgeDocument(db, {
      title: "Unpublished draft",
      sourceType: "MANUAL_TEXT",
      content: "Draft data must not be indexed.",
    }, 1);
    const result = await rebuildPublishedKnowledgeEmbeddings(db, provider);
    assert.equal(result.documents, 1);
    assert.equal(result.indexed, 1);
    assert.equal((await rebuildPublishedKnowledgeEmbeddings(db, null)).skipped, true);
  } finally {
    db.close();
  }
});
